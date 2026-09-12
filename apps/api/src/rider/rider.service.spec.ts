import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RiderService } from './rider.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { WebhooksService } from '../webhooks/webhooks.service.js';
import type { UploadsService } from '../uploads/uploads.service.js';
import { DeliveryFailureReasonEnum } from './dto/rider-fail-task.dto.js';

describe('RiderService', () => {
  let service: RiderService;
  let mockPrisma: any;
  let mockWebhooks: any;
  let mockUploads: any;

  beforeEach(() => {
    mockPrisma = {
      delivery: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        update: vi.fn(),
      },
      proofOfDelivery: {
        create: vi.fn((args) => Promise.resolve({ id: 'pod_abc', ...args.data, createdAt: new Date() })),
      },
      correction: {
        create: vi.fn((args) => Promise.resolve({ id: 'cor_123', ...args.data })),
      },
      $transaction: vi.fn((cb) => cb(mockPrisma)),
    };

    mockWebhooks = {
      dispatch: vi.fn().mockResolvedValue({ dispatched: true }),
    };

    mockUploads = {
      saveBase64Image: vi.fn().mockResolvedValue({ url: '/uploads/pod.jpg', filename: 'pod.jpg', size: 1024 }),
    };

    service = new RiderService(
      mockPrisma as PrismaService,
      mockWebhooks as WebhooksService,
      mockUploads as UploadsService,
    );
  });

  it('should look up task with spatial details by ID or tracking reference', async () => {
    mockPrisma.delivery.findFirst.mockResolvedValue({
      id: 'dlv_9922',
      trackingReference: 'LM-GOURMET-9922',
      status: 'DISPATCHED',
      recipientName: 'Chioma Adebayo',
      recipientPhone: '+2348012345678',
      isBaseline: false,
      callAttempts: 0,
      expectedOtp: '4892',
      location: {
        id: 'loc_lekki',
        landmarkText: 'Opposite Total Filling Station',
        gateDescription: 'Black iron slider gate',
        unitPath: 'Flat 4B, 2nd floor, blue door',
        photoUrl: '/uploads/gate.jpg',
        latitude: 6.4474,
        longitude: 3.4731,
      },
      merchant: {
        id: 'mer_123',
        name: 'Gourmet Foods',
        slug: 'gourmet-foods',
      },
      proofs: [],
    });

    const task = await service.getTask('LM-GOURMET-9922');
    expect(task.id).toBe('dlv_9922');
    expect(task.trackingReference).toBe('LM-GOURMET-9922');
    expect(task.expectedOtpRequired).toBe(true);
    expect(task.location?.gateDescription).toBe('Black iron slider gate');
    expect(task.location?.unitPath).toBe('Flat 4B, 2nd floor, blue door');
  });

  it('should transition task to IN_TRANSIT and dispatch delivery.en_route webhook', async () => {
    mockPrisma.delivery.findFirst.mockResolvedValue({
      id: 'dlv_9922',
      trackingReference: 'LM-GOURMET-9922',
      status: 'DISPATCHED',
      merchant: { id: 'mer_123', name: 'Gourmet Foods' },
      location: { latitude: 6.44, longitude: 3.47, landmarkText: 'Lekki' },
    });

    mockPrisma.delivery.update.mockResolvedValue({
      id: 'dlv_9922',
      trackingReference: 'LM-GOURMET-9922',
      status: 'IN_TRANSIT',
      recipientName: 'Chioma Adebayo',
      location: { latitude: 6.44, longitude: 3.47, landmarkText: 'Lekki' },
    });

    const result = await service.updateStatus('dlv_9922', { status: 'IN_TRANSIT' });

    expect(result.success).toBe(true);
    expect(mockWebhooks.dispatch).toHaveBeenCalledWith(
      'mer_123',
      'delivery.en_route',
      expect.objectContaining({
        deliveryId: 'dlv_9922',
        status: 'IN_TRANSIT',
      }),
    );
  });

  it('should complete task, verify OTP, generate certificate and dispatch delivery.delivered webhook', async () => {
    mockPrisma.delivery.findFirst.mockResolvedValue({
      id: 'dlv_9922',
      merchantId: 'mer_123',
      trackingReference: 'LM-GOURMET-9922',
      status: 'IN_TRANSIT',
      recipientName: 'Chioma Adebayo',
      expectedOtp: '4892',
      location: {
        latitude: 6.4474,
        longitude: 3.4731,
        landmarkText: 'Total Admiralty',
        gateDescription: 'Black Gate',
      },
    });

    mockPrisma.delivery.update.mockResolvedValue({
      id: 'dlv_9922',
      trackingReference: 'LM-GOURMET-9922',
      status: 'DELIVERED',
      callAttempts: 0,
      recipientName: 'Chioma Adebayo',
    });

    const result = await service.completeTask('LM-GOURMET-9922', {
      otpCode: '4892',
      callAttempts: 0,
      podPhotoUrl: '/uploads/dropoff.jpg',
      riderName: 'Ibrahim (Courier)',
      riderVehicle: 'Motorcycle TVS Neo XR',
    });

    expect(result.success).toBe(true);
    expect(result.proof.otpVerified).toBe(true);
    expect(result.proof.statusCategory).toBe('TRUSTED');
    expect(result.certificate.verificationHash).toMatch(/^SHA256: [a-f0-9]{12}$/);
    expect(mockWebhooks.dispatch).toHaveBeenCalledWith(
      'mer_123',
      'delivery.delivered',
      expect.objectContaining({
        deliveryId: 'dlv_9922',
        status: 'DELIVERED',
        otpVerified: true,
      }),
    );
  });

  it('should fail task and dispatch delivery.failed webhook', async () => {
    mockPrisma.delivery.findFirst.mockResolvedValue({
      id: 'dlv_9922',
      merchantId: 'mer_123',
      trackingReference: 'LM-GOURMET-9922',
      status: 'IN_TRANSIT',
      callAttempts: 1,
    });

    mockPrisma.delivery.update.mockResolvedValue({
      id: 'dlv_9922',
      trackingReference: 'LM-GOURMET-9922',
      status: 'FAILED',
      failureReason: DeliveryFailureReasonEnum.CUSTOMER_UNREACHABLE,
      callAttempts: 3,
    });

    const result = await service.failTask('LM-GOURMET-9922', {
      failureReason: DeliveryFailureReasonEnum.CUSTOMER_UNREACHABLE,
      callAttempts: 3,
      notes: 'Customer phone switched off for 45 minutes.',
    });

    expect(result.success).toBe(true);
    expect(mockWebhooks.dispatch).toHaveBeenCalledWith(
      'mer_123',
      'delivery.failed',
      expect.objectContaining({
        deliveryId: 'dlv_9922',
        status: 'FAILED',
        failureReason: DeliveryFailureReasonEnum.CUSTOMER_UNREACHABLE,
      }),
    );
  });

  it('should submit rider location correction to ops audit queue', async () => {
    mockPrisma.delivery.findFirst.mockResolvedValue({
      id: 'dlv_9922',
      trackingReference: 'LM-GOURMET-9922',
      merchant: { id: 'mer_123' },
      location: { id: 'loc_1', landmarkText: 'Lekki Toll', gateDescription: 'Black gate' },
    });

    const result = await service.submitCorrection('LM-GOURMET-9922', {
      reportedGate: 'Silver sliding gate with intercom',
      originalGate: 'Black gate',
      pinDriftMeters: 40,
    });

    expect(result.success).toBe(true);
    expect(mockPrisma.correction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          merchantId: 'mer_123',
          reportedGate: 'Silver sliding gate with intercom',
          type: 'GATE_CONFLICT',
        }),
      }),
    );
  });
});
