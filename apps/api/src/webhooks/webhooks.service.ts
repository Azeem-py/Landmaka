import { Injectable, BadRequestException } from '@nestjs/common';
import crypto from 'node:crypto';
import dns from 'node:dns';
import net from 'node:net';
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

  private isPrivateIp(ip: string): boolean {
    if (net.isIPv4(ip)) {
      const parts = ip.split('.').map(Number);
      if (parts.length !== 4) return true;
      // 0.0.0.0/8 (Current network)
      if (parts[0] === 0) return true;
      // 10.0.0.0/8 (Private)
      if (parts[0] === 10) return true;
      // 127.0.0.0/8 (Loopback)
      if (parts[0] === 127) return true;
      // 169.254.0.0/16 (Link-local / Cloud metadata)
      if (parts[0] === 169 && parts[1] === 254) return true;
      // 172.16.0.0/12 (Private)
      if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
      // 192.168.0.0/16 (Private)
      if (parts[0] === 192 && parts[1] === 168) return true;
      // 100.64.0.0/10 (Carrier-grade NAT)
      if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
      // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved)
      if (parts[0] >= 224) return true;
      return false;
    }

    if (net.isIPv6(ip)) {
      const normalized = ip.toLowerCase();
      if (normalized === '::1' || normalized === '0:0:0:0:0:0:0:1') return true;
      if (normalized === '::' || normalized === '0:0:0:0:0:0:0:0') return true;
      if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) return true;
      if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
      if (normalized.startsWith('::ffff:')) {
        const v4Part = normalized.replace('::ffff:', '');
        return this.isPrivateIp(v4Part);
      }
      return false;
    }

    return true;
  }

  /**
   * SSRF Guard: Blocks attempts to target internal RFC1918, loopback, or cloud metadata endpoints.
   */
  private async validateWebhookUrl(urlStr: string): Promise<void> {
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

    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      throw new BadRequestException(
        'Invalid webhook destination URL: internal network addresses are prohibited for security.',
      );
    }

    if (net.isIP(host)) {
      if (this.isPrivateIp(host)) {
        throw new BadRequestException(
          'Invalid webhook destination URL: private IP ranges, loopback, and cloud metadata addresses are prohibited.',
        );
      }
      return;
    }

    try {
      const records = await dns.promises.lookup(host, { all: true });
      for (const record of records) {
        if (this.isPrivateIp(record.address)) {
          throw new BadRequestException(
            'Invalid webhook destination URL: hostname resolves to prohibited internal/private address.',
          );
        }
      }
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      // If DNS lookup fails (e.g. offline testing or mock hostnames), let fetch handle unreachable destination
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
    await this.validateWebhookUrl(trimmedUrl);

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
    await this.validateWebhookUrl(targetUrl);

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

  /**
   * Automated Event Bus Dispatcher: Sends signed HMAC webhooks for live lifecycle events.
   * Resilient and non-blocking: logs delivery attempts without breaking primary operations.
   */
  async dispatch(
    merchantId: string,
    event: string,
    data: Record<string, any>,
  ): Promise<{ dispatched: boolean; statusCode?: number; error?: string }> {
    try {
      const merchant = await this.prisma.merchant.findUnique({
        where: { id: merchantId },
        select: { id: true, name: true, webhookUrl: true },
      });

      if (!merchant?.webhookUrl) {
        return { dispatched: false, error: 'No webhook URL configured for merchant.' };
      }

      const targetUrl = merchant.webhookUrl.trim();

      try {
        await this.validateWebhookUrl(targetUrl);
      } catch (validationErr: any) {
        await this.prisma.webhookLog.create({
          data: {
            merchantId,
            event,
            endpoint: targetUrl,
            statusCode: 400,
            payload: JSON.stringify({ error: validationErr.message, data }),
          },
        });
        return { dispatched: false, statusCode: 400, error: validationErr.message };
      }

      const payload = {
        id: `evt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        event,
        timestamp: new Date().toISOString(),
        merchantId,
        merchantName: merchant.name,
        data,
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
        const timeoutId = setTimeout(() => controller.abort(), 5000);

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
        statusCode = 502;
        dispatchError = 'Destination unreachable. Request timed out or network error.';
      }

      await this.prisma.webhookLog.create({
        data: {
          merchantId,
          event,
          endpoint: targetUrl,
          statusCode,
          payload: serializedPayload,
        },
      });

      return {
        dispatched: !dispatchError,
        statusCode,
        error: dispatchError || undefined,
      };
    } catch (unexpectedErr: any) {
      return {
        dispatched: false,
        error: unexpectedErr?.message || 'Failed to dispatch webhook.',
      };
    }
  }
}

