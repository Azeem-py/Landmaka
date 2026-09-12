import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DeliveriesService } from './deliveries.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { WebhooksService } from '../webhooks/webhooks.service.js';

describe('DeliveriesService', () => {
  let service: DeliveriesService;
  let mockPrisma: any;
  let mockWebhooks: any;

  beforeEach(() => {
    mockPrisma = {
      delivery: {
        create: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
      },
      location: {
        findFirst: vi.fn(),
      },
    };

    mockWebhooks = {
      dispatch: vi.fn().mockResolvedValue({ dispatched: true }),
    };

    service = new DeliveriesService(
      mockPrisma as PrismaService,
      mockWebhooks as WebhooksService,
    );
  });

  it('should create a delivery record', async () => {
    mockPrisma.delivery.create.mockResolvedValue({
      id: 'dlv_1',
      trackingReference: 'LM-GOURMET-001',
      status: 'PENDING',
    });

    const result = await service.create('mer_123', {
      trackingReference: 'LM-GOURMET-001',
      recipientName: 'Chioma Adebayo',
    });

    expect(result.id).toBe('dlv_1');
    expect(mockPrisma.delivery.create).toHaveBeenCalled();
  });

  it('should dispatch delivery.delivered webhook on recordOutcome when delivered', async () => {
    mockPrisma.delivery.findFirst.mockResolvedValue({
      id: 'dlv_1',
      merchantId: 'mer_123',
      trackingReference: 'LM-GOURMET-001',
      status: 'IN_TRANSIT',
    });

    mockPrisma.delivery.update.mockResolvedValue({
      id: 'dlv_1',
      merchantId: 'mer_123',
      trackingReference: 'LM-GOURMET-001',
      status: 'DELIVERED',
      callAttempts: 0,
      location: {
        id: 'loc_1',
        latitude: 6.4474,
        longitude: 3.4731,
        landmarkText: 'Opposite Admiralty Way Gate',
      },
    });

    const result = await service.recordOutcome('mer_123', 'dlv_1', {
      status: 'DELIVERED',
      callAttempts: 0,
      transitDurationMinutes: 18,
    });

    expect(result.status).toBe('DELIVERED');
    expect(mockWebhooks.dispatch).toHaveBeenCalledWith(
      'mer_123',
      'delivery.delivered',
      expect.objectContaining({
        deliveryId: 'dlv_1',
        status: 'DELIVERED',
        trackingReference: 'LM-GOURMET-001',
      }),
    );
  });

  it('should dispatch delivery.failed webhook on recordOutcome when delivery fails', async () => {
    mockPrisma.delivery.findFirst.mockResolvedValue({
      id: 'dlv_2',
      merchantId: 'mer_123',
      trackingReference: 'LM-GOURMET-002',
      status: 'IN_TRANSIT',
    });

    mockPrisma.delivery.update.mockResolvedValue({
      id: 'dlv_2',
      merchantId: 'mer_123',
      trackingReference: 'LM-GOURMET-002',
      status: 'FAILED',
      failureReason: 'CUSTOMER_UNREACHABLE',
      callAttempts: 4,
    });

    const result = await service.recordOutcome('mer_123', 'dlv_2', {
      status: 'FAILED',
      failureReason: 'CUSTOMER_UNREACHABLE',
      callAttempts: 4,
    });

    expect(result.status).toBe('FAILED');
    expect(mockWebhooks.dispatch).toHaveBeenCalledWith(
      'mer_123',
      'delivery.failed',
      expect.objectContaining({
        deliveryId: 'dlv_2',
        status: 'FAILED',
        failureReason: 'CUSTOMER_UNREACHABLE',
      }),
    );
  });

  it('should dispatch delivery.en_route when status changes to IN_TRANSIT in update', async () => {
    mockPrisma.delivery.findFirst.mockResolvedValue({
      id: 'dlv_3',
      merchantId: 'mer_123',
      status: 'PENDING',
    });

    mockPrisma.delivery.update.mockResolvedValue({
      id: 'dlv_3',
      merchantId: 'mer_123',
      status: 'IN_TRANSIT',
      trackingReference: 'LM-GOURMET-003',
    });

    await service.update('mer_123', 'dlv_3', {
      status: 'IN_TRANSIT',
    });

    expect(mockWebhooks.dispatch).toHaveBeenCalledWith(
      'mer_123',
      'delivery.en_route',
      expect.objectContaining({
        status: 'IN_TRANSIT',
      }),
    );
  });
});
