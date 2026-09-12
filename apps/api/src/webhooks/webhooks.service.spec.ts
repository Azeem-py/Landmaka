import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WebhooksService } from './webhooks.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('WebhooksService', () => {
  let service: WebhooksService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      merchant: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      webhookLog: {
        findMany: vi.fn(),
        create: vi.fn((args) => Promise.resolve({ id: 'wh_123', ...args.data })),
      },
      delivery: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      location: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      dispatchHub: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };

    service = new WebhooksService(mockPrisma as PrismaService);
  });

  it('should retrieve webhook config and subscribed events', async () => {
    mockPrisma.merchant.findUnique.mockResolvedValue({
      webhookUrl: 'https://api.merchant.com/webhooks',
    });
    mockPrisma.webhookLog.findMany.mockResolvedValue([]);

    const result = await service.getWebhookConfig('mer_123');
    expect(result.webhookUrl).toBe('https://api.merchant.com/webhooks');
    expect(result.subscribedEvents).toContain('delivery.delivered');
  });

  it('should update webhook URL', async () => {
    mockPrisma.merchant.update.mockResolvedValue({
      webhookUrl: 'https://api.new-url.com/webhooks',
    });

    const result = await service.updateWebhook('mer_123', {
      webhookUrl: 'https://api.new-url.com/webhooks',
    });

    expect(result.success).toBe(true);
    expect(result.webhookUrl).toBe('https://api.new-url.com/webhooks');
  });

  it('should test webhook event dispatch', async () => {
    mockPrisma.merchant.findUnique.mockResolvedValue({
      webhookUrl: 'https://api.merchant.com/webhooks',
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));

    const result = await service.testWebhook('mer_123', {
      event: 'delivery.delivered',
    });

    expect(result.success).toBe(true);
    expect(result.log.statusCode).toBe(200);
    expect(mockPrisma.webhookLog.create).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('should report delivery failure instead of faking success when the destination is unreachable', async () => {
    mockPrisma.merchant.findUnique.mockResolvedValue({
      webhookUrl: 'https://api.merchant.com/webhooks',
    });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('fetch failed')));

    const result = await service.testWebhook('mer_123', {
      event: 'delivery.delivered',
    });

    expect(result.success).toBe(false);
    expect(result.log.statusCode).toBe(502);
    expect(mockPrisma.webhookLog.create).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('should reject private loopback or metadata endpoints for SSRF protection in production', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await expect(
        service.updateWebhook('mer_123', { webhookUrl: 'http://169.254.169.254/latest/meta-data' }),
      ).rejects.toThrow();
      await expect(
        service.updateWebhook('mer_123', { webhookUrl: 'http://127.0.0.1:5432' }),
      ).rejects.toThrow();
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  it('should dispatch live delivery webhook event successfully and create log', async () => {
    mockPrisma.merchant.findUnique.mockResolvedValue({
      id: 'mer_123',
      name: 'Gourmet Foods',
      webhookUrl: 'https://api.merchant.com/webhooks',
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));

    const result = await service.dispatch('mer_123', 'delivery.delivered', {
      trackingReference: 'LM-TEST-123',
      status: 'DELIVERED',
    });

    expect(result.dispatched).toBe(true);
    expect(result.statusCode).toBe(200);
    expect(mockPrisma.webhookLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          merchantId: 'mer_123',
          event: 'delivery.delivered',
          statusCode: 200,
        }),
      }),
    );
    vi.unstubAllGlobals();
  });

  it('should gracefully handle dispatch when merchant has no webhookUrl', async () => {
    mockPrisma.merchant.findUnique.mockResolvedValue({
      id: 'mer_123',
      name: 'Gourmet Foods',
      webhookUrl: null,
    });

    const result = await service.dispatch('mer_123', 'delivery.delivered', {
      trackingReference: 'LM-TEST-123',
    });

    expect(result.dispatched).toBe(false);
    expect(result.error).toContain('No webhook URL configured');
  });
});


