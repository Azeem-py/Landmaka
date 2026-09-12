import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CustomersService } from './customers.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { JwtService } from '@nestjs/jwt';
import type { ResendEmailService } from './resend-email.service.js';

describe('CustomersService', () => {
  let service: CustomersService;
  let prismaMock: any;
  let jwtServiceMock: any;
  let resendEmailServiceMock: any;

  beforeEach(() => {
    prismaMock = {
      customer: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      customerLocation: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      customerConsent: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      customerOtp: {
        create: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
      },
      merchant: {
        findUnique: vi.fn(),
      },
      location: {
        create: vi.fn(),
      },
    };

    jwtServiceMock = {
      sign: vi.fn().mockReturnValue('mock_jwt_token_123'),
      verify: vi.fn().mockReturnValue({ sub: 'cust_1', role: 'CUSTOMER' }),
    };

    resendEmailServiceMock = {
      sendOtpEmail: vi.fn().mockResolvedValue({ success: true, id: 'resend_email_123' }),
      sendConsentInviteEmail: vi.fn().mockResolvedValue({ success: true, id: 'resend_invite_123' }),
    };

    service = new CustomersService(
      prismaMock as unknown as PrismaService,
      jwtServiceMock as unknown as JwtService,
      resendEmailServiceMock as unknown as ResendEmailService,
    );
  });

  it('should normalize Nigerian phone numbers correctly', () => {
    expect(service.normalizePhone('08012345678')).toBe('+2348012345678');
    expect(service.normalizePhone('2348012345678')).toBe('+2348012345678');
    expect(service.normalizePhone('+234 801-234-5678')).toBe('+2348012345678');
  });

  it('should request mocked OTP 123456 for SMS phone numbers', async () => {
    prismaMock.customerOtp.create.mockResolvedValue({
      id: 'otp_1',
      identifier: '+2348012345678',
      code: '123456',
    });

    const result = await service.requestOtp({ identifier: '08012345678' });
    expect(result.success).toBe(true);
    expect(result.code).toBe('123456');
    expect(result.isMocked).toBe(true);
    expect(prismaMock.customerOtp.create).toHaveBeenCalled();
    expect(resendEmailServiceMock.sendOtpEmail).not.toHaveBeenCalled();
  });

  it('should send real OTP email via Resend when identifier is an email address', async () => {
    prismaMock.customerOtp.create.mockResolvedValue({
      id: 'otp_2',
      identifier: 'customer@example.com',
      code: '891234',
    });

    const result = await service.requestOtp({ identifier: 'Customer@example.com' });
    expect(result.success).toBe(true);
    expect(result.isMocked).toBe(false);
    expect(resendEmailServiceMock.sendOtpEmail).toHaveBeenCalledWith(
      'customer@example.com',
      expect.stringMatching(/^\d{6}$/),
    );
    expect(prismaMock.customerOtp.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          identifier: 'customer@example.com',
        }),
      }),
    );
  });


  it('should verify OTP and issue JWT session token', async () => {
    prismaMock.customer.findFirst.mockResolvedValue(null);
    prismaMock.customer.create.mockResolvedValue({
      id: 'cust_1',
      phoneNumber: '+2348012345678',
      email: null,
      fullName: 'Adebayo',
    });

    const result = await service.verifyOtp({
      identifier: '08012345678',
      code: '123456',
      name: 'Adebayo',
    });

    expect(result.success).toBe(true);
    expect(result.token).toBe('mock_jwt_token_123');
    expect(result.customer.phoneNumber).toBe('+2348012345678');
    expect(jwtServiceMock.sign).toHaveBeenCalled();
  });

  it('should perform privacy-masked merchant lookup', async () => {
    prismaMock.customer.findUnique.mockResolvedValue({
      id: 'cust_1',
      phoneNumber: '+2348012345678',
      fullName: 'Adebayo Kolawole',
      savedLocations: [{ id: 'loc_1', label: 'Home', isDefault: true }],
      consents: [],
    });

    const result = await service.merchantLookup('merch_1', { phoneNumber: '08012345678' });
    expect(result.hasProfile).toBe(true);
    expect(result.hasActiveConsent).toBe(false);
    expect(result.maskedPhone).toContain('***');
    expect(result.savedLocationsCount).toBe(1);
  });

  it('should generate email consent link when business registers customer', async () => {
    prismaMock.merchant.findUnique.mockResolvedValue({ id: 'merch_1', name: 'Chowdeck Delivery' });
    prismaMock.customer.findUnique.mockResolvedValue(null);
    prismaMock.customer.create.mockResolvedValue({
      id: 'cust_new',
      phoneNumber: '+2348012345678',
      email: 'customer@example.com',
      fullName: 'Chioma Okeke',
    });
    prismaMock.customerConsent.create.mockResolvedValue({
      id: 'cns_1',
      status: 'PENDING',
      consentToken: 'lm_cns_test123',
    });

    const result = await service.merchantRequestConsent('merch_1', {
      phoneNumber: '08012345678',
      customerEmail: 'customer@example.com',
      customerName: 'Chioma Okeke',
    });

    expect(result.success).toBe(true);
    expect(result.consentUrl).toContain('/lite/consent?token=');
    expect(result.mockOtp).toBe('123456');
    expect(prismaMock.customerConsent.create).toHaveBeenCalled();
  });

  it('should sign consent, clone location for merchant, and activate customer profile', async () => {
    const mockConsent = {
      id: 'cns_1',
      consentToken: 'lm_cns_token_abc',
      merchantId: 'merch_1',
      customer: {
        id: 'cust_1',
        phoneNumber: '+2348012345678',
        fullName: 'Adebayo Kolawole',
        email: 'ade@example.com',
      },
      merchant: {
        id: 'merch_1',
        name: 'Gourmet Foods',
      },
      customerLocation: null,
    };

    prismaMock.customerConsent.findUnique.mockResolvedValue(mockConsent);
    prismaMock.customerLocation.create.mockResolvedValue({
      id: 'loc_saved',
      customerId: 'cust_1',
      landmarkText: 'Beside Total Filling Station',
      latitude: 6.4474,
      longitude: 3.4842,
    });
    prismaMock.location.create.mockResolvedValue({
      id: 'merch_loc_1',
      merchantId: 'merch_1',
    });
    prismaMock.customerConsent.update.mockResolvedValue({
      ...mockConsent,
      status: 'GRANTED',
    });

    const result = await service.signConsentByToken({
      consentToken: 'lm_cns_token_abc',
      landmarkText: 'Beside Total Filling Station',
      gateDescription: 'Black sliding gate',
    });

    expect(result.success).toBe(true);
    expect(result.location).toBeDefined();
    expect(result.consent.status).toBe('GRANTED');
    expect(prismaMock.location.create).toHaveBeenCalled();
    expect(jwtServiceMock.sign).toHaveBeenCalled();
  });

  it('should revoke consent when requested by customer', async () => {
    prismaMock.customerConsent.findFirst.mockResolvedValue({
      id: 'cns_1',
      customerId: 'cust_1',
      status: 'GRANTED',
    });
    prismaMock.customerConsent.update.mockResolvedValue({
      id: 'cns_1',
      status: 'REVOKED',
    });

    const result = await service.revokeConsent('cust_1', 'cns_1');
    expect(result.success).toBe(true);
    expect(result.consent.status).toBe('REVOKED');
  });

  it('should return public delivery pass for valid non-expired consent token', async () => {
    prismaMock.customerConsent.findFirst.mockResolvedValue({
      id: 'cns_1',
      consentToken: 'lm_cns_valid_token',
      expiresAt: new Date(Date.now() + 86400000), // tomorrow
      status: 'GRANTED',
      customerLocation: {
        id: 'loc_1',
        label: 'Home',
        landmarkText: 'Opposite Mall',
        gateDescription: 'Blue gate',
        latitude: 6.45,
        longitude: 3.45,
        customer: { fullName: 'Tunde Bakare', phoneNumber: '+2348011223344' },
      },
    });

    const pass = await service.getPublicPass('lm_cns_valid_token');
    expect(pass.landmarkText).toBe('Opposite Mall');
    expect(pass.recipientPhone).toContain('***');
  });

  it('should throw NotFoundException if public pass consent token has expired', async () => {
    prismaMock.customerConsent.findFirst.mockResolvedValue({
      id: 'cns_1',
      consentToken: 'lm_cns_expired',
      expiresAt: new Date(Date.now() - 10000), // expired
      status: 'GRANTED',
      customerLocation: {
        id: 'loc_1',
        customer: { fullName: 'Tunde Bakare', phoneNumber: '+2348011223344' },
      },
    });

    await expect(service.getPublicPass('lm_cns_expired')).rejects.toThrow('expired');
  });
});
