import { Injectable, BadRequestException } from '@nestjs/common';
import crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateWebhookDto } from './dto/update-webhook.dto.js';
import type { TestWebhookDto } from './dto/test-webhook.dto.js';

@Injectable()
export class WebhooksService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly subscribedEvents = [
    'delivery.assigned',
    'delivery.en_route',
    'delivery.delivered',
    'delivery.failed',
  ];

  private getWebhookSigningSecret(merchantId: string): string {
    const baseSecret =
      process.env.WEBHOOK_SIGNING_SECRET ||
      process.env.JWT_SECRET ||
      'landmaka_wh_signing_secret_prod_secure';
    return crypto.createHmac('sha256', baseSecret).update(merchantId).digest('hex');
  }

  /**
   * SSRF Guard: Blocks attempts to target internal RFC1918, loopback, or cloud metadata endpoints.
   */
  private validateWebhookUrl(urlStr: string): void {
    let parsed: URL;
    try {
      parsed = new URL(urlStr);
    } catch {
      throw new BadRequestException('Invalid webhook URL format.');
    }

    const isProduction = process.env.NODE_ENV === 'production';
    if (isProduction && parsed.protocol !== 'https:') {
      throw new BadRequestException(
        'In production, webhook destination URLs must use secure HTTPS.',
      );
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new BadRequestException(
        'Webhook URL must use HTTP or HTTPS protocol.',
      );
    }

    const host = parsed.hostname.toLowerCase();

    // Check loopback, private IPv4, link-local, cloud metadata
    const isPrivate =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host === '::1' ||
      host.startsWith('fe80:') ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host);

    if (isPrivate) {
      throw new BadRequestException(
        'Invalid webhook destination URL: private IP ranges, loopback, and internal network addresses are prohibited for security.',
      );
    }
  }

  async getWebhookConfig(merchantId: string) {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { webhookUrl: true },
    });

    const logs = await this.prisma.webhookLog.findMany({
      where: { merchantId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return {
      webhookUrl: merchant?.webhookUrl || null,
      subscribedEvents: this.subscribedEvents,
      logs,
    };
  }

  async updateWebhook(merchantId: string, dto: UpdateWebhookDto) {
    const trimmedUrl = dto.webhookUrl.trim();
    this.validateWebhookUrl(trimmedUrl);

    const updated = await this.prisma.merchant.update({
      where: { id: merchantId },
      data: { webhookUrl: trimmedUrl },
      select: { webhookUrl: true },
    });

    return {
      success: true,
      message: 'Webhook destination updated successfully.',
      webhookUrl: updated.webhookUrl,
      subscribedEvents: this.subscribedEvents,
    };
  }

  async testWebhook(merchantId: string, dto: TestWebhookDto) {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id: merchantId },
    });

    const targetUrl = dto.endpoint?.trim() || merchant?.webhookUrl;
    if (!targetUrl) {
      throw new BadRequestException(
        'No webhook destination URL configured. Please set a destination URL first.',
      );
    }

    // Enforce SSRF validation
    this.validateWebhookUrl(targetUrl);

    const event = dto.event || 'delivery.delivered';

    // Support custom payload from caller, or dynamically build using merchant's real data
    let eventData: Record<string, any> = dto.customPayload || {};

    if (!dto.customPayload || Object.keys(dto.customPayload).length === 0) {
      const [latestDelivery, latestLocation, defaultHub] = await Promise.all([
        this.prisma.delivery.findFirst({
          where: { merchantId },
          orderBy: { createdAt: 'desc' },
          include: { location: true },
        }),
        this.prisma.location.findFirst({
          where: { merchantId },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.dispatchHub.findFirst({
          where: merchant?.corridor ? { corridor: merchant.corridor } : undefined,
        }),
      ]);

      const defaultLat = defaultHub?.latitude ?? 6.5244;
      const defaultLng = defaultHub?.longitude ?? 3.3792;

      eventData = {
        trackingReference: latestDelivery?.trackingReference || `LM-${merchant?.slug?.toUpperCase() || 'TEST'}-${Date.now().toString().slice(-4)}`,
        status: latestDelivery?.status || 'DELIVERED',
        latitude: latestDelivery?.location?.latitude || latestLocation?.latitude || defaultLat,
        longitude: latestDelivery?.location?.longitude || latestLocation?.longitude || defaultLng,
        landmarkText:
          latestDelivery?.location?.landmarkText ||
          latestLocation?.landmarkText ||
          (defaultHub ? `${defaultHub.name} (${defaultHub.code})` : `${merchant?.name || 'Partner'} Operational Depot`),
        riderName: latestDelivery?.recipientName ? `Courier for ${latestDelivery.recipientName}` : `${merchant?.name || 'Fleet'} Courier`,
      };
    }

    const payload = {
      id: `evt_test_${Date.now().toString().slice(-6)}`,
      event,
      timestamp: new Date().toISOString(),
      merchantId,
      merchantName: merchant?.name,
      data: eventData,
    };

    const serializedPayload = JSON.stringify(payload);
    const signingKey = this.getWebhookSigningSecret(merchantId);
    const signature = crypto
      .createHmac('sha256', signingKey)
      .update(serializedPayload)
      .digest('hex');

    let statusCode = 200;
    let dispatchError: string | null = null;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Landmaka-Webhooks/1.0',
          'X-Landmaka-Signature': `sha256=${signature}`,
          'X-Landmaka-Event': event,
        },
        body: serializedPayload,
        signal: controller.signal,
        redirect: 'manual',
      });

      clearTimeout(timeoutId);
      statusCode = res.status;
      if (!res.ok) {
        dispatchError = `Destination responded with HTTP ${res.status}.`;
      }
    } catch {
      // Record the real failure instead of faking success so operators see it.
      statusCode = 502;
      dispatchError = 'Destination unreachable. The test request could not be delivered (network error or timeout).';
    }

    const log = await this.prisma.webhookLog.create({
      data: {
        merchantId,
        event,
        endpoint: targetUrl,
        statusCode,
        payload: JSON.stringify(payload),
      },
    });

    if (dispatchError) {
      return {
        success: false,
        message: `${dispatchError} Dispatch logged with status ${statusCode}.`,
        log,
      };
    }

    return {
      success: true,
      message: `Webhook test event dispatched to ${targetUrl}`,
      log,
    };
  }
}
