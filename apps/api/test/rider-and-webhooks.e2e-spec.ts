import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Rider Cockpit & Automated Webhook Event Bus (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let testMerchantId: string;
  let testDeliveryId: string;
  let testTrackingRef: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: false,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);

    // Create a temporary merchant with a test webhook destination
    const merchant = await prisma.merchant.create({
      data: {
        name: 'Gourmet Foods Pilot Fleet',
        slug: `gourmet-fleet-${Date.now()}`,
        webhookUrl: 'https://example.com/api/webhooks/landmaka',
        deliveryTier: 'Pilot Tier - 1k to 10k',
      },
    });
    testMerchantId = merchant.id;

    // Create a location with spatial gate details
    const location = await prisma.location.create({
      data: {
        merchantId: testMerchantId,
        latitude: 6.4474,
        longitude: 3.4731,
        landmarkText: 'Directly opposite Admiralty Way Hub',
        gateDescription: 'Black iron motorized slider gate',
        unitPath: 'Block B, 2nd floor on the left, blue door',
      },
    });

    testTrackingRef = `LM-TEST-${Date.now().toString().slice(-5)}`;

    // Create an active delivery with expected OTP
    const delivery = await prisma.delivery.create({
      data: {
        merchantId: testMerchantId,
        locationId: location.id,
        trackingReference: testTrackingRef,
        recipientName: 'Chioma Adebayo',
        recipientPhone: '+2348012345678',
        status: 'DISPATCHED',
        expectedOtp: '4892',
        notes: 'Call customer if gate security asks for badge.',
      },
    });
    testDeliveryId = delivery.id;
  });

  afterAll(async () => {
    // Cleanup created test records
    await prisma.proofOfDelivery.deleteMany({ where: { merchantId: testMerchantId } });
    await prisma.correction.deleteMany({ where: { merchantId: testMerchantId } });
    await prisma.delivery.deleteMany({ where: { merchantId: testMerchantId } });
    await prisma.location.deleteMany({ where: { merchantId: testMerchantId } });
    await prisma.webhookLog.deleteMany({ where: { merchantId: testMerchantId } });
    await prisma.merchant.delete({ where: { id: testMerchantId } }).catch(() => {});
    await app.close();
  });

  it('GET /api/v1/rider/tasks should list active assignments', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/rider/tasks')
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    const found = res.body.find((t: any) => t.id === testDeliveryId);
    expect(found).toBeDefined();
    expect(found.trackingReference).toBe(testTrackingRef);
    expect(found.expectedOtpRequired).toBe(true);
  });

  it('GET /api/v1/rider/tasks/:id should fetch spatial guidance and gate photos', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/rider/tasks/${testTrackingRef}`)
      .expect(200);

    expect(res.body.id).toBe(testDeliveryId);
    expect(res.body.recipientName).toBe('Chioma Adebayo');
    expect(res.body.location).toBeDefined();
    expect(res.body.location.gateDescription).toBe('Black iron motorized slider gate');
    expect(res.body.location.unitPath).toBe('Block B, 2nd floor on the left, blue door');
  });

  it('PATCH /api/v1/rider/tasks/:id/status should start transit and create delivery.en_route webhook log', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/v1/rider/tasks/${testDeliveryId}/status`)
      .send({ status: 'IN_TRANSIT' })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.delivery.status).toBe('IN_TRANSIT');

    // Verify webhook log created
    const log = await prisma.webhookLog.findFirst({
      where: { merchantId: testMerchantId, event: 'delivery.en_route' },
    });
    expect(log).toBeDefined();
  });

  it('POST /api/v1/rider/tasks/:id/correction should submit gate change to ops queue', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/rider/tasks/${testDeliveryId}/correction`)
      .send({
        reportedGate: 'Gate painted dark gray with new camera',
        pinDriftMeters: 15,
        riderName: 'Ibrahim (Courier)',
      })
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.correction.status).toBeDefined();
  });

  it('POST /api/v1/rider/tasks/:id/complete should certify POD and create delivery.delivered webhook log', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/rider/tasks/${testTrackingRef}/complete`)
      .send({
        otpCode: '4892',
        callAttempts: 0,
        riderName: 'Ibrahim (Courier)',
        riderVehicle: 'Motorcycle TVS Neo XR',
      })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.certificate.verificationHash).toMatch(/^SHA256: [a-f0-9]{12}$/);
    expect(res.body.certificate.otpVerified).toBe(true);
    expect(res.body.certificate.statusCategory).toBe('TRUSTED');

    // Confirm delivery marked DELIVERED in database
    const updatedDelivery = await prisma.delivery.findUnique({
      where: { id: testDeliveryId },
    });
    expect(updatedDelivery?.status).toBe('DELIVERED');

    // Confirm webhook log recorded for delivery.delivered
    const deliveredLog = await prisma.webhookLog.findFirst({
      where: { merchantId: testMerchantId, event: 'delivery.delivered' },
    });
    expect(deliveredLog).toBeDefined();
  });
});
