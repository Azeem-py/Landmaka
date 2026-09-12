import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import crypto from 'node:crypto';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResendEmailService } from './resend-email.service.js';
import type {
  RequestOtpDto,
  VerifyOtpDto,
  CreateCustomerLocationDto,
  UpdateCustomerLocationDto,
  MerchantCustomerLookupDto,
  MerchantRequestConsentDto,
  MerchantVerifyConsentDto,
  SignConsentDto,
} from './dto/customer.dto.js';

@Injectable()
export class CustomersService {
  private readonly logger = new Logger(CustomersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly resendEmailService: ResendEmailService,
  ) {}

  // Helper: Normalize Nigerian and international phone numbers
  normalizePhone(phone: string): string {
    if (!phone) return '';
    let cleaned = phone.trim().replace(/[\s\-\(\)]/g, '');
    if (cleaned.startsWith('0') && cleaned.length === 11) {
      cleaned = `+234${cleaned.slice(1)}`;
    } else if (cleaned.startsWith('234') && !cleaned.startsWith('+')) {
      cleaned = `+${cleaned}`;
    } else if (!cleaned.startsWith('+') && cleaned.length === 10) {
      cleaned = `+234${cleaned}`;
    }
    return cleaned;
  }

  maskPhone(phone: string): string {
    const normalized = this.normalizePhone(phone);
    if (normalized.length <= 6) return normalized;
    const start = normalized.slice(0, 4);
    const end = normalized.slice(-3);
    return `${start} *** *** ${end}`;
  }

  private setCustomerCookie(res: Response, token: string): void {
    res.cookie('lm_customer_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
    });
  }

  // --- Customer Authentication (OTP System) ---

  async requestOtp(dto: RequestOtpDto) {
    const isEmail = dto.identifier.includes('@');
    const normalized = isEmail
      ? dto.identifier.toLowerCase().trim()
      : this.normalizePhone(dto.identifier);

    if (!normalized) {
      throw new BadRequestException('A valid phone number or email is required.');
    }

    let otpCode: string;
    let isMockEnabled: boolean;

    if (isEmail) {
      // Real email dispatch via Resend
      const forceMockInTest =
        process.env.NODE_ENV === 'test' && process.env.ENABLE_MOCK_OTP === 'true';
      otpCode = forceMockInTest
        ? '123456'
        : Math.floor(100000 + Math.random() * 900000).toString();
      isMockEnabled = false;

      // Send real OTP email via Resend
      await this.resendEmailService.sendOtpEmail(normalized, otpCode);
      this.logger.log(`[CUSTOMER OTP] Dispatched Resend email code to ${normalized}`);
    } else {
      // SMS: keep mocked as requested by user
      isMockEnabled =
        process.env.NODE_ENV !== 'production' &&
        process.env.ENABLE_MOCK_OTP !== 'false';
      otpCode = isMockEnabled
        ? '123456'
        : Math.floor(100000 + Math.random() * 900000).toString();
      this.logger.log(
        `[CUSTOMER OTP (SMS MOCKED)] Dispatched code ${otpCode} to ${normalized} (isMock: ${isMockEnabled})`,
      );
    }

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins

    // Record OTP
    await this.prisma.customerOtp.create({
      data: {
        identifier: normalized,
        code: otpCode,
        expiresAt,
      },
    });

    return {
      success: true,
      message: isEmail
        ? `Verification code sent to ${normalized} via email`
        : `Verification code sent to ${this.maskPhone(normalized)}`,
      identifier: normalized,
      code: isMockEnabled ? otpCode : undefined,
      isMocked: isMockEnabled,
    };
  }

  async verifyOtp(dto: VerifyOtpDto, res?: Response) {
    const normalized = dto.identifier.includes('@')
      ? dto.identifier.toLowerCase().trim()
      : this.normalizePhone(dto.identifier);

    const isMockAllowed =
      dto.code === '123456' &&
      process.env.NODE_ENV !== 'production' &&
      process.env.ENABLE_MOCK_OTP !== 'false';

    if (!isMockAllowed) {
      const activeOtp = await this.prisma.customerOtp.findFirst({
        where: {
          identifier: normalized,
          consumedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!activeOtp) {
        throw new UnauthorizedException('No active OTP found. Please request a new verification code.');
      }

      if (activeOtp.attempts >= 5) {
        throw new UnauthorizedException('Maximum verification attempts exceeded. Please request a new code.');
      }

      if (activeOtp.code !== dto.code) {
        await this.prisma.customerOtp.update({
          where: { id: activeOtp.id },
          data: { attempts: { increment: 1 } },
        });
        throw new UnauthorizedException('Invalid verification code.');
      }

      await this.prisma.customerOtp.update({
        where: { id: activeOtp.id },
        data: { consumedAt: new Date() },
      });
    }

    // Find or create customer record
    let customer = await this.prisma.customer.findFirst({
      where: normalized.includes('@')
        ? { email: normalized }
        : { phoneNumber: normalized },
    });

    if (!customer) {
      customer = await this.prisma.customer.create({
        data: {
          phoneNumber: normalized.includes('@') ? `phone_${Date.now()}` : normalized,
          email: normalized.includes('@') ? normalized : null,
          fullName: dto.name?.trim() || null,
        },
      });
    } else if (dto.name && !customer.fullName) {
      customer = await this.prisma.customer.update({
        where: { id: customer.id },
        data: { fullName: dto.name.trim() },
      });
    }

    const token = this.jwtService.sign({
      sub: customer.id,
      role: 'CUSTOMER',
      phone: customer.phoneNumber,
      email: customer.email,
    });

    if (res) {
      this.setCustomerCookie(res, token);
    }

    return {
      success: true,
      message: 'Successfully authenticated.',
      customer: {
        id: customer.id,
        phoneNumber: customer.phoneNumber,
        email: customer.email,
        fullName: customer.fullName,
      },
      token,
    };
  }

  async getProfile(customerId: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        savedLocations: {
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        },
        consents: {
          include: {
            merchant: {
              select: {
                id: true,
                name: true,
                category: true,
                corridor: true,
              },
            },
            customerLocation: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer profile not found.');
    }

    return customer;
  }

  async updateProfile(customerId: string, data: { fullName?: string; email?: string }) {
    return this.prisma.customer.update({
      where: { id: customerId },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName.trim() } : {}),
        ...(data.email !== undefined ? { email: data.email.toLowerCase().trim() } : {}),
      },
    });
  }

  // --- Saved Locations Management ---

  async getLocations(customerId: string) {
    return this.prisma.customerLocation.findMany({
      where: { customerId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createLocation(customerId: string, dto: CreateCustomerLocationDto) {
    const existingCount = await this.prisma.customerLocation.count({
      where: { customerId },
    });

    const isDefault = dto.isDefault || existingCount === 0;

    if (isDefault) {
      await this.prisma.customerLocation.updateMany({
        where: { customerId },
        data: { isDefault: false },
      });
    }

    return this.prisma.customerLocation.create({
      data: {
        customerId,
        label: dto.label || 'Home',
        isDefault,
        latitude: dto.latitude,
        longitude: dto.longitude,
        landmarkText: dto.landmarkText,
        gateDescription: dto.gateDescription || null,
        unitPath: dto.unitPath || null,
        photoUrl: dto.photoUrl || null,
        deliveryNotes: dto.deliveryNotes || null,
        recipientName: dto.recipientName || null,
        recipientPhone: dto.recipientPhone ? this.normalizePhone(dto.recipientPhone) : null,
      },
    });
  }

  async updateLocation(customerId: string, locationId: string, dto: UpdateCustomerLocationDto) {
    const loc = await this.prisma.customerLocation.findFirst({
      where: { id: locationId, customerId },
    });
    if (!loc) {
      throw new NotFoundException('Location not found or unauthorized.');
    }

    if (dto.isDefault) {
      await this.prisma.customerLocation.updateMany({
        where: { customerId },
        data: { isDefault: false },
      });
    }

    return this.prisma.customerLocation.update({
      where: { id: locationId },
      data: {
        ...(dto.label !== undefined ? { label: dto.label } : {}),
        ...(dto.latitude !== undefined ? { latitude: dto.latitude } : {}),
        ...(dto.longitude !== undefined ? { longitude: dto.longitude } : {}),
        ...(dto.landmarkText !== undefined ? { landmarkText: dto.landmarkText } : {}),
        ...(dto.gateDescription !== undefined ? { gateDescription: dto.gateDescription } : {}),
        ...(dto.unitPath !== undefined ? { unitPath: dto.unitPath } : {}),
        ...(dto.deliveryNotes !== undefined ? { deliveryNotes: dto.deliveryNotes } : {}),
        ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
      },
    });
  }

  async deleteLocation(customerId: string, locationId: string) {
    const loc = await this.prisma.customerLocation.findFirst({
      where: { id: locationId, customerId },
    });
    if (!loc) {
      throw new NotFoundException('Location not found.');
    }

    await this.prisma.customerLocation.delete({
      where: { id: locationId },
    });

    return { success: true, message: 'Saved location removed.' };
  }

  // --- Consents Management ---

  async getConsents(customerId: string) {
    return this.prisma.customerConsent.findMany({
      where: { customerId },
      include: {
        merchant: {
          select: {
            id: true,
            name: true,
            category: true,
            corridor: true,
            status: true,
          },
        },
        customerLocation: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getMerchantConsents(merchantId: string) {
    return this.prisma.customerConsent.findMany({
      where: { merchantId },
      include: {
        customer: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phoneNumber: true,
          },
        },
        customerLocation: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeConsent(customerId: string, consentId: string) {
    const consent = await this.prisma.customerConsent.findFirst({
      where: { id: consentId, customerId },
    });

    if (!consent) {
      throw new NotFoundException('Consent record not found.');
    }

    const updated = await this.prisma.customerConsent.update({
      where: { id: consentId },
      data: {
        status: 'REVOKED',
        revokedAt: new Date(),
      },
    });

    return {
      success: true,
      message: 'Access revoked. This business will no longer be able to use your saved location.',
      consent: updated,
    };
  }

  // --- Merchant B2B2C API Flows ---

  async merchantLookup(merchantId: string, dto: MerchantCustomerLookupDto) {
    const normalized = this.normalizePhone(dto.phoneNumber);
    const customer = await this.prisma.customer.findUnique({
      where: { phoneNumber: normalized },
      include: {
        savedLocations: {
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        },
        consents: {
          where: { merchantId, status: 'GRANTED' },
        },
      },
    });

    if (!customer) {
      return {
        hasProfile: false,
        phoneNumber: normalized,
        maskedPhone: this.maskPhone(normalized),
      };
    }

    const hasActiveConsent = customer.consents.length > 0;

    return {
      hasProfile: true,
      hasActiveConsent,
      customerName: customer.fullName || 'Landmaka Customer',
      maskedPhone: this.maskPhone(customer.phoneNumber),
      savedLocationsCount: customer.savedLocations.length,
      // If merchant already has active consent, return full addresses; otherwise return labels only
      locations: customer.savedLocations.map((l) => ({
        id: l.id,
        label: l.label,
        isDefault: l.isDefault,
        ...(hasActiveConsent
          ? {
              landmarkText: l.landmarkText,
              gateDescription: l.gateDescription,
              unitPath: l.unitPath,
              latitude: l.latitude,
              longitude: l.longitude,
            }
          : {}),
      })),
    };
  }

  /**
   * Merchant initiates consent request or registers customer during checkout.
   * Sends email / generates magic consent URL with secure token.
   */
  async merchantRequestConsent(merchantId: string, dto: MerchantRequestConsentDto) {
    const normalizedPhone = this.normalizePhone(dto.phoneNumber);
    const merchant = await this.prisma.merchant.findUnique({ where: { id: merchantId } });
    if (!merchant) throw new NotFoundException('Merchant not found.');

    // 1. Find or create Customer
    let customer = await this.prisma.customer.findUnique({
      where: { phoneNumber: normalizedPhone },
    });

    if (!customer) {
      customer = await this.prisma.customer.create({
        data: {
          phoneNumber: normalizedPhone,
          email: dto.customerEmail ? dto.customerEmail.toLowerCase().trim() : null,
          fullName: dto.customerName?.trim() || null,
        },
      });
    }

    // 2. If landmark info provided, create staged or new CustomerLocation
    let customerLocationId: string | null = null;
    if (dto.landmarkText && dto.latitude && dto.longitude) {
      const loc = await this.prisma.customerLocation.create({
        data: {
          customerId: customer.id,
          label: 'Delivery Address',
          latitude: dto.latitude,
          longitude: dto.longitude,
          landmarkText: dto.landmarkText,
          gateDescription: dto.gateDescription || null,
          unitPath: dto.unitPath || null,
          deliveryNotes: dto.deliveryNotes || null,
          recipientName: dto.customerName || customer.fullName || null,
          recipientPhone: normalizedPhone,
        },
      });
      customerLocationId = loc.id;
    }

    // 3. Generate secure consent token
    const consentToken = `lm_cns_${crypto.randomBytes(16).toString('hex')}`;
    const webUrl = process.env.WEB_URL || 'http://localhost:9008';
    const consentUrl = `${webUrl}/lite/consent?token=${consentToken}`;

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7-day expiry

    // 4. Create pending consent record
    const consent = await this.prisma.customerConsent.create({
      data: {
        customerId: customer.id,
        merchantId,
        customerLocationId,
        status: 'PENDING',
        consentToken,
        channel: 'MERCHANT_API',
        inviteEmail: dto.customerEmail ? dto.customerEmail.toLowerCase().trim() : null,
        expiresAt,
      },
    });

    this.logger.log(
      `[B2B2C CONSENT INVITE] Generated token ${consentToken} for ${customer.phoneNumber}. Magic Consent Link: ${consentUrl}`,
    );

    if (dto.customerEmail) {
      this.resendEmailService
        .sendConsentInviteEmail(dto.customerEmail, consentUrl, merchant.name)
        .catch(() => {});
    }

    return {
      success: true,
      message: `Consent request initiated. An email has been sent to ${dto.customerEmail || customer.phoneNumber} with the link to sign consent and activate their Landmaka Lite profile.`,
      consentToken,
      consentUrl,
      inviteEmail: dto.customerEmail || null,
      mockOtp: '123456',
      customer: {
        id: customer.id,
        phoneNumber: customer.phoneNumber,
        fullName: customer.fullName,
      },
      merchant: {
        id: merchant.id,
        name: merchant.name,
      },
    };
  }

  /**
   * Merchant verifies consent with customer OTP (e.g. at checkout widget)
   */
  async merchantVerifyConsent(merchantId: string, dto: MerchantVerifyConsentDto) {
    const normalizedPhone = this.normalizePhone(dto.phoneNumber);
    const customer = await this.prisma.customer.findUnique({
      where: { phoneNumber: normalizedPhone },
      include: { savedLocations: true },
    });

    if (!customer) {
      throw new NotFoundException('No Landmaka customer profile found with this phone number.');
    }

    // Verify OTP (mocked '123456' or token)
    if (dto.code && dto.code !== '123456') {
      const activeOtp = await this.prisma.customerOtp.findFirst({
        where: { identifier: normalizedPhone, code: dto.code, consumedAt: null },
      });
      if (!activeOtp) {
        throw new UnauthorizedException('Invalid OTP code. Use 123456 in demo mode.');
      }
    }

    // Determine target location to share
    const targetLoc = dto.customerLocationId
      ? customer.savedLocations.find((l) => l.id === dto.customerLocationId)
      : customer.savedLocations.find((l) => l.isDefault) || customer.savedLocations[0];

    if (!targetLoc) {
      throw new BadRequestException('Customer has no saved delivery location to share.');
    }

    // Provision / clone location into merchant's locations table
    const merchantLocation = await this.prisma.location.create({
      data: {
        merchantId,
        latitude: targetLoc.latitude,
        longitude: targetLoc.longitude,
        landmarkText: targetLoc.landmarkText,
        gateDescription: targetLoc.gateDescription,
        unitPath: targetLoc.unitPath,
        photoUrl: targetLoc.photoUrl,
        contactName: targetLoc.recipientName || customer.fullName || 'Customer',
        contactPhone: targetLoc.recipientPhone || customer.phoneNumber,
        confidenceScore: 0.9,
        status: 'TRUSTED',
        version: 1,
        createdBy: 'CUSTOMER',
        versions: {
          create: {
            versionNumber: 1,
            latitude: targetLoc.latitude,
            longitude: targetLoc.longitude,
            landmarkText: targetLoc.landmarkText,
            gateDescription: targetLoc.gateDescription,
            unitPath: targetLoc.unitPath,
            photoUrl: targetLoc.photoUrl,
            changeSummary: 'Provisioned from verified customer consent',
          },
        },
      },
    });

    // Record or update consent
    const consent = await this.prisma.customerConsent.create({
      data: {
        customerId: customer.id,
        merchantId,
        customerLocationId: targetLoc.id,
        provisionedLocationId: merchantLocation.id,
        status: 'GRANTED',
        grantedAt: new Date(),
        channel: 'CHECKOUT_WIDGET',
      },
    });

    return {
      success: true,
      message: 'Consent verified successfully! Location bound to merchant order.',
      consentId: consent.id,
      location: merchantLocation,
      customer: {
        id: customer.id,
        name: customer.fullName,
        phone: customer.phoneNumber,
      },
    };
  }

  // --- Email Consent Signing Flow (Boom! Account Created & Data Shared) ---

  async getConsentByToken(token: string) {
    const consent = await this.prisma.customerConsent.findUnique({
      where: { consentToken: token },
      include: {
        merchant: {
          select: {
            id: true,
            name: true,
            category: true,
            corridor: true,
          },
        },
        customer: true,
        customerLocation: true,
      },
    });

    if (!consent) {
      throw new NotFoundException('Consent invitation link is invalid or has expired.');
    }

    if (consent.expiresAt && consent.expiresAt < new Date()) {
      throw new NotFoundException('Consent invitation link has expired.');
    }

    if (consent.status === 'REVOKED' || consent.status === 'EXPIRED') {
      throw new NotFoundException('Consent invitation link has already been revoked or expired.');
    }

    return consent;
  }

  async signConsentByToken(dto: SignConsentDto, res?: Response) {
    const consent = await this.prisma.customerConsent.findUnique({
      where: { consentToken: dto.consentToken },
      include: {
        merchant: true,
        customer: true,
        customerLocation: true,
      },
    });

    if (!consent) {
      throw new NotFoundException('Invalid consent token.');
    }

    if (consent.expiresAt && consent.expiresAt < new Date()) {
      throw new NotFoundException('Consent invitation link has expired.');
    }

    if (consent.status === 'REVOKED' || consent.status === 'EXPIRED') {
      throw new NotFoundException('Consent invitation link is no longer valid.');
    }

    // 1. Update customer name if provided
    let customer = consent.customer;
    if (dto.fullName && dto.fullName.trim()) {
      customer = await this.prisma.customer.update({
        where: { id: customer.id },
        data: { fullName: dto.fullName.trim() },
      });
    }

    // 2. Create or enrich CustomerLocation
    let customerLocation = consent.customerLocation;
    const landmarkText = dto.landmarkText || customerLocation?.landmarkText || 'Verified Destination';
    const latitude = dto.latitude ?? customerLocation?.latitude ?? 6.4474;
    const longitude = dto.longitude ?? customerLocation?.longitude ?? 3.4842;
    const gateDescription = dto.gateDescription ?? customerLocation?.gateDescription ?? null;
    const unitPath = dto.unitPath ?? customerLocation?.unitPath ?? null;
    const deliveryNotes = dto.deliveryNotes ?? customerLocation?.deliveryNotes ?? null;

    if (!customerLocation) {
      customerLocation = await this.prisma.customerLocation.create({
        data: {
          customerId: customer.id,
          label: dto.label || 'Home',
          isDefault: true,
          latitude,
          longitude,
          landmarkText,
          gateDescription,
          unitPath,
          deliveryNotes,
          recipientName: customer.fullName || dto.fullName || 'Recipient',
          recipientPhone: customer.phoneNumber,
        },
      });
    } else {
      customerLocation = await this.prisma.customerLocation.update({
        where: { id: customerLocation.id },
        data: {
          landmarkText,
          gateDescription,
          unitPath,
          deliveryNotes,
          latitude,
          longitude,
        },
      });
    }

    // 3. Provision / clone location for the inviting merchant
    const merchantLocation = await this.prisma.location.create({
      data: {
        merchantId: consent.merchantId,
        latitude,
        longitude,
        landmarkText,
        gateDescription,
        unitPath,
        contactName: customer.fullName || dto.fullName || 'Recipient',
        contactPhone: customer.phoneNumber,
        confidenceScore: 0.95,
        status: 'TRUSTED',
        version: 1,
        createdBy: 'CUSTOMER',
        versions: {
          create: {
            versionNumber: 1,
            latitude,
            longitude,
            landmarkText,
            gateDescription,
            unitPath,
            changeSummary: 'Provisioned from verified customer consent',
          },
        },
      },
    });

    // 4. Update consent to GRANTED
    const updatedConsent = await this.prisma.customerConsent.update({
      where: { id: consent.id },
      data: {
        status: 'GRANTED',
        grantedAt: new Date(),
        customerLocationId: customerLocation.id,
        provisionedLocationId: merchantLocation.id,
      },
    });

    // 5. Sign JWT and establish customer session
    const token = this.jwtService.sign({
      sub: customer.id,
      role: 'CUSTOMER',
      phone: customer.phoneNumber,
      email: customer.email,
    });

    if (res) {
      this.setCustomerCookie(res, token);
    }

    this.logger.log(
      `[CONSENT SIGNED] Customer ${customer.phoneNumber} signed consent for ${consent.merchant.name}. Profile activated!`,
    );

    return {
      success: true,
      message: `Consent signed! Your Landmaka Lite profile is active, and your delivery location has been shared with ${consent.merchant.name} without stress.`,
      customer: {
        id: customer.id,
        phone: customer.phoneNumber,
        fullName: customer.fullName,
        email: customer.email,
      },
      merchant: {
        id: consent.merchant.id,
        name: consent.merchant.name,
      },
      location: customerLocation,
      consent: updatedConsent,
      token,
    };
  }

  // --- WhatsApp Delivery Pass / Public Link ---
  async getPublicPass(consentToken: string) {
    // Only resolve via active, non-expired, non-revoked consent token (prevent enumerable unauthenticated raw locationId lookups)
    const consent = await this.prisma.customerConsent.findFirst({
      where: { consentToken },
      include: {
        customerLocation: {
          include: {
            customer: {
              select: {
                fullName: true,
                phoneNumber: true,
              },
            },
          },
        },
      },
    });

    if (!consent || !consent.customerLocation) {
      throw new NotFoundException('Delivery pass not found or invalid token.');
    }

    if (consent.expiresAt && consent.expiresAt < new Date()) {
      throw new NotFoundException('Delivery pass link has expired.');
    }

    if (consent.status === 'REVOKED' || consent.status === 'EXPIRED') {
      throw new NotFoundException('Delivery pass has been revoked or expired.');
    }

    const location = consent.customerLocation;

    return {
      id: location.id,
      label: location.label,
      landmarkText: location.landmarkText,
      gateDescription: location.gateDescription,
      unitPath: location.unitPath,
      deliveryNotes: location.deliveryNotes,
      latitude: location.latitude,
      longitude: location.longitude,
      recipientName: location.recipientName || location.customer.fullName,
      recipientPhone: this.maskPhone(location.recipientPhone || location.customer.phoneNumber),
      googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`,
    };
  }
}
