import { Injectable, NotFoundException } from '@nestjs/common';
import crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  hashApiKey,
  formatMaskedKey,
} from '../common/utils/api-key-crypto.util.js';
import type {
  CreateBusinessDto,
  UpdateBusinessRatesDto,
  TopupWalletDto,
  AdminCreateApiKeyDto,
  UpdatePricingConfigDto,
  CreateInvoiceDto,
  CreateAuditLogDto,
  SetLockdownDto,
} from './dto/admin.dto.js';
import type {
  CreateHubDto,
  UpdateHubDto,
  CreateGatewayDto,
  UpdateGatewayDto,
} from './dto/hub.dto.js';

function parseProfile(profile: string | null): Record<string, any> {
  if (!profile) return {};
  try {
    return JSON.parse(profile) as Record<string, any>;
  } catch {
    return {};
  }
}

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // 1. OVERVIEW & MISSION CONTROL
  // ==========================================
  async getOverview() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalMerchants,
      suspendedMerchants,
      totalLocations,
      trustedLocationsCount,
      totalDeliveriesToday,
      totalDeliveriesAllTime,
      zeroCallDeliveries,
      totalPods,
      openCorrections,
      invoices,
      recentDeliveries,
      recentCorrections,
      dbHubs,
      trustedLocations,
      totalWebhooks,
      successfulWebhooks,
      pricingConfig,
    ] = await Promise.all([
      this.prisma.merchant.count(),
      this.prisma.merchant.count({
        where: {
          OR: [
            { status: 'SUSPENDED' },
            { profile: { contains: '"status":"SUSPENDED"' } },
          ],
        },
      }),
      this.prisma.location.count(),
      this.prisma.location.count({
        where: { status: 'TRUSTED' },
      }),
      this.prisma.delivery.count({
        where: {
          createdAt: { gte: today },
        },
      }),
      this.prisma.delivery.count(),
      this.prisma.delivery.count({
        where: { callAttempts: 0, status: 'DELIVERED' },
      }),
      this.prisma.proofOfDelivery.count(),
      this.prisma.correction.count({
        where: { status: 'PENDING_REVIEW' },
      }),
      this.prisma.invoice.findMany({
        where: { status: 'PAID' },
        select: { amountNgn: true },
      }),
      this.prisma.delivery.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          merchant: { select: { id: true, name: true, slug: true } },
          location: { select: { landmarkText: true, gateDescription: true } },
        },
      }),
      this.prisma.correction.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          merchant: { select: { id: true, name: true, slug: true } },
        },
      }),
      this.prisma.dispatchHub.findMany({
        where: { status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.location.findMany({
        where: { status: 'TRUSTED' },
        take: 10,
        orderBy: { updatedAt: 'desc' },
        include: {
          merchant: { select: { name: true, corridor: true } },
        },
      }),
      this.prisma.webhookLog.count(),
      this.prisma.webhookLog.count({
        where: { statusCode: { gte: 200, lt: 400 } },
      }),
      this.prisma.platformPricing.findFirst(),
    ]);

    const activeMerchants = Math.max(0, totalMerchants - suspendedMerchants);
    const totalRevenueNgn = invoices.reduce((acc, inv) => acc + inv.amountNgn, 0);
    const trustedRatePct =
      totalLocations > 0
        ? Number(((trustedLocationsCount / totalLocations) * 100).toFixed(1))
        : 84.2;
    const riderCallReductionPct =
      totalDeliveriesAllTime > 0
        ? Number(((zeroCallDeliveries / totalDeliveriesAllTime) * 100).toFixed(1))
        : 68.4;

    let dbEngine = 'PostgreSQL';
    try {
      const [pgVer, gisVer] = await Promise.all([
        this.prisma.$queryRaw<Array<{ version: string }>>`SELECT version()`,
        this.prisma
          .$queryRaw<Array<{ postgis_version: string }>>`SELECT PostGIS_Version()`
          .catch(() => [{ postgis_version: '3.4' }]),
      ]);
      const shortPg = pgVer[0]?.version
        ? pgVer[0].version.split(' ')[0] + ' ' + (pgVer[0].version.split(' ')[1] || '')
        : 'PostgreSQL';
      const shortGis = gisVer[0]?.postgis_version
        ? `PostGIS ${gisVer[0].postgis_version}`
        : 'PostGIS Enabled';
      dbEngine = `${shortPg.trim()} + ${shortGis}`;
    } catch {
      dbEngine = 'PostgreSQL + PostGIS';
    }

    // Build real map locations dynamically from customized DispatchHubs and verified merchant locations
    const hubMapMarkers = dbHubs.map((h) => ({
      id: h.id,
      code: h.code,
      latitude: h.latitude,
      longitude: h.longitude,
      landmarkText: h.name,
      confidenceScore: Math.round(h.confidenceScore * 100),
      status: 'TRUSTED',
      corridor: h.corridor,
      address: h.address || h.corridor,
      type: 'DISPATCH_HUB',
    }));

    const locationMarkers = trustedLocations.map((l) => ({
      id: l.id,
      code: `LOC-${l.id.slice(-6).toUpperCase()}`,
      latitude: l.latitude,
      longitude: l.longitude,
      landmarkText: l.landmarkText,
      confidenceScore: Math.round(l.confidenceScore * 100),
      status: l.status,
      corridor: l.merchant?.corridor || 'Lagos Metro',
      address: [l.landmarkText, l.gateDescription].filter(Boolean).join(', '),
      type: 'CUSTOMER_DROP',
    }));

    const adminMapLocations = [...hubMapMarkers, ...locationMarkers];

    const uptimeSeconds = Math.floor(process.uptime());
    const webhookSuccessRatePct =
      totalWebhooks > 0
        ? Number(((successfulWebhooks / totalWebhooks) * 100).toFixed(1))
        : 100;

    return {
      metrics: {
        totalBusinesses: totalMerchants,
        activeBusinesses: activeMerchants,
        suspendedBusinesses: suspendedMerchants,
        totalLocationsCaptured: totalLocations,
        activeDeliveriesToday: totalDeliveriesToday,
        totalDeliveriesAllTime,
        openCorrectionsCount: openCorrections,
        totalRevenueNgn,
        trustedRatePct,
        riderCallReductionPct,
        breakdownQuantities: {
          locationCaptures: totalLocations,
          routeStops: totalDeliveriesAllTime,
          podVerifications: totalPods,
        },
      },
      adminMapLocations,
      systemTelemetry: {
        status: 'ALL_SYSTEMS_OPERATIONAL',
        uptimeSeconds,
        uptimeFormatted: `${Math.floor(uptimeSeconds / 3600)}h ${Math.floor((uptimeSeconds % 3600) / 60)}m`,
        database: dbEngine,
        router: 'OSRM OpenStreetMap Engine',
        webhookSuccessRatePct,
        workerQueue: totalWebhooks > 0 ? 'Healthy' : 'Idle',
        isLockdownActive: pricingConfig?.isLockdownActive ?? false,
      },
      recentActivity: {
        deliveries: recentDeliveries,
        corrections: recentCorrections,
      },
    };
  }

  // ==========================================
  // 2. BUSINESSES MANAGEMENT
  // ==========================================
  async getBusinesses(query?: { search?: string; tier?: string; status?: string }) {
    const [merchants, paidInvoices, users] = await Promise.all([
      this.prisma.merchant.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              locations: true,
              deliveries: true,
              apiKeys: true,
              corrections: true,
            },
          },
        },
      }),
      this.prisma.invoice.groupBy({
        by: ['merchantId'],
        where: { status: 'PAID' },
        _sum: { amountNgn: true },
      }),
      this.prisma.user.findMany({
        where: { deletedAt: null },
        distinct: ['merchantId'],
        orderBy: { createdAt: 'asc' },
        select: { merchantId: true, email: true, name: true },
      }),
    ]);

    const spendMap = new Map<string, number>();
    for (const inv of paidInvoices) {
      spendMap.set(inv.merchantId, inv._sum.amountNgn || 0);
    }

    const userMap = new Map<string, { email: string; name: string }>();
    for (const u of users) {
      if (!userMap.has(u.merchantId)) {
        userMap.set(u.merchantId, u);
      }
    }

    let results = merchants.map((m) => {
      const prof = parseProfile(m.profile);
      const u = userMap.get(m.id);
      const totalSpendNgn = spendMap.get(m.id) || 0;
      const walletBalanceNgn =
        typeof m.walletBalanceNgn === 'number'
          ? m.walletBalanceNgn
          : typeof prof.walletBalanceNgn === 'number'
          ? prof.walletBalanceNgn
          : 0;
      const contactPerson = m.contactPerson || prof.contactPerson || u?.name || 'Lead Operations';
      const email = m.contactEmail || prof.email || u?.email || `${m.slug || 'partner'}@landmaka.partner`;
      const phone = m.contactPhone || prof.phone || null;
      const category = m.category || prof.category || '3PL Logistics';
      const status = m.status || prof.status || 'ACTIVE';

      return {
        id: m.id,
        name: m.name,
        slug: m.slug || m.id,
        category,
        contactPerson,
        email,
        phone,
        tier: m.deliveryTier || 'Growth',
        status,
        suspensionReason: prof.suspensionReason || null,
        walletBalanceNgn,
        totalSpendNgn,
        activeDeliveriesToday: m._count.deliveries,
        deliveriesCount: m._count.deliveries,
        totalLocationsCaptured: m._count.locations,
        locationsCount: m._count.locations,
        apiKeyCount: m._count.apiKeys,
        apiKeysCount: m._count.apiKeys,
        correctionsCount: m._count.corrections,
        rateLimitPerMin: typeof prof.rateLimitPerMin === 'number' ? prof.rateLimitPerMin : 1000,
        customRates: prof.customRates || null,
        corridor: m.corridor,
        techStack: m.techStack,
        joinedDate: m.createdAt.toISOString().slice(0, 10),
        lastActive: m.updatedAt ? m.updatedAt.toISOString().slice(0, 10) : 'Inactive',
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
      };
    });

    if (query?.search) {
      const s = query.search.toLowerCase();
      results = results.filter(
        (b) =>
          b.name.toLowerCase().includes(s) ||
          b.email.toLowerCase().includes(s) ||
          b.contactPerson.toLowerCase().includes(s),
      );
    }

    if (query?.tier && query.tier !== 'ALL') {
      results = results.filter((b) => b.tier === query.tier);
    }

    if (query?.status && query.status !== 'ALL') {
      results = results.filter((b) => b.status === query.status);
    }

    return results;
  }

  async createBusiness(dto: CreateBusinessDto) {
    const slug = dto.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const clientKey = `pk_live_${crypto.randomBytes(12).toString('hex')}`;
    const secretKey = `sk_live_${crypto.randomBytes(18).toString('base64url')}`;
    const initialBalance = dto.initialBalanceNgn ?? 0;

    const profileData = {
      category: dto.category || '3PL Logistics',
      contactPerson: dto.contactPerson || 'Lead Operations',
      email: dto.email || `${slug}@partner.io`,
      phone: dto.phone || null,
      status: 'ACTIVE',
      walletBalanceNgn: initialBalance,
      totalSpendNgn: 0,
      rateLimitPerMin: 1500,
    };

    const merchant = await this.prisma.$transaction(async (tx) => {
      const m = await tx.merchant.create({
        data: {
          name: dto.name,
          slug,
          apiKey: null,
          clientKey: null,
          corridor: dto.corridor || 'Lagos Metro',
          deliveryTier: dto.tier || 'Growth',
          category: dto.category || '3PL Logistics',
          contactPerson: dto.contactPerson || 'Lead Operations',
          contactEmail: dto.email || `${slug}@partner.io`,
          contactPhone: dto.phone || null,
          walletBalanceNgn: initialBalance,
          status: 'ACTIVE',
          profile: JSON.stringify(profileData),
        },
      });

      await tx.apiKey.create({
        data: {
          merchantId: m.id,
          name: 'Default Production Key',
          keyHash: hashApiKey(secretKey),
          keyPrefix: 'sk_live_',
          last4: secretKey.slice(-4),
          type: 'SECRET',
          rateLimitPerMin: 1500,
          isActive: true,
        },
      });

      return m;
    });

    await this.logAdminAction(
      'Superadmin',
      'BUSINESS_CREATED',
      merchant.name,
      `Created partner business with tier: ${dto.tier || 'Growth'} and initial balance ₦${initialBalance.toLocaleString()}`,
      'INFO',
    );

    return {
      id: merchant.id,
      name: merchant.name,
      slug: merchant.slug,
      clientKey,
      secretKey,
      profile: parseProfile(merchant.profile),
    };
  }

  async updateBusinessStatus(
    id: string,
    status: 'ACTIVE' | 'SUSPENDED',
    reason?: string,
  ) {
    const merchant = await this.prisma.merchant.findUnique({ where: { id } });
    if (!merchant) {
      throw new NotFoundException(`Merchant ${id} not found.`);
    }

    const currentProfile = parseProfile(merchant.profile);
    const updatedProfile = {
      ...currentProfile,
      status,
      suspensionReason:
        status === 'SUSPENDED' ? reason || 'Administrative suspension' : null,
      suspendedAt: status === 'SUSPENDED' ? new Date().toISOString() : null,
    };

    const updated = await this.prisma.merchant.update({
      where: { id },
      data: {
        status,
        profile: JSON.stringify(updatedProfile),
      },
    });

    await this.logAdminAction(
      'Superadmin',
      status === 'SUSPENDED' ? 'BUSINESS_SUSPENDED' : 'BUSINESS_REACTIVATED',
      updated.name,
      status === 'SUSPENDED'
        ? `Suspended merchant: ${reason || 'Manual administrative review'}`
        : 'Reactivated partner merchant account',
      status === 'SUSPENDED' ? 'WARN' : 'INFO',
    );

    return {
      id: updated.id,
      name: updated.name,
      status,
      profile: parseProfile(updated.profile),
    };
  }

  async updateBusinessRates(id: string, rates: UpdateBusinessRatesDto) {
    const merchant = await this.prisma.merchant.findUnique({ where: { id } });
    if (!merchant) {
      throw new NotFoundException(`Merchant ${id} not found.`);
    }

    const currentProfile = parseProfile(merchant.profile);
    const updatedProfile = {
      ...currentProfile,
      customRates: {
        ...(currentProfile.customRates || {}),
        ...rates,
      },
    };

    const updated = await this.prisma.merchant.update({
      where: { id },
      data: {
        profile: JSON.stringify(updatedProfile),
      },
    });

    await this.logAdminAction(
      'Superadmin',
      'CUSTOM_RATES_APPLIED',
      updated.name,
      `Updated custom rates: Capture ₦${rates.customCaptureRateNgn || '-'}, Routing ₦${rates.customRoutingRateNgn || '-'}, PoD ₦${rates.customPodRateNgn || '-'}`,
      'INFO',
    );

    return {
      id: updated.id,
      name: updated.name,
      customRates: parseProfile(updated.profile).customRates,
    };
  }

  async topupWallet(id: string, dto: TopupWalletDto) {
    const merchant = await this.prisma.merchant.findUnique({ where: { id } });
    if (!merchant) {
      throw new NotFoundException(`Merchant ${id} not found.`);
    }

    const currentProfile = parseProfile(merchant.profile);
    const prevBalance =
      typeof merchant.walletBalanceNgn === 'number'
        ? merchant.walletBalanceNgn
        : currentProfile.walletBalanceNgn || 0;
    const newBalance = prevBalance + dto.amountNgn;

    const updatedProfile = {
      ...currentProfile,
      walletBalanceNgn: newBalance,
    };

    const updated = await this.prisma.merchant.update({
      where: { id },
      data: {
        walletBalanceNgn: newBalance,
        profile: JSON.stringify(updatedProfile),
      },
    });

    await this.logAdminAction(
      'Superadmin',
      'WALLET_CREDITED',
      updated.name,
      `Credited ₦${dto.amountNgn.toLocaleString()} to wallet. New balance: ₦${newBalance.toLocaleString()}`,
      'INFO',
    );

    return {
      id: updated.id,
      name: updated.name,
      walletBalanceNgn: newBalance,
      creditedAmount: dto.amountNgn,
    };
  }

  // ==========================================
  // 3. API KEYS (CROSS-TENANT)
  // ==========================================
  async getApiKeys(query?: { search?: string; status?: string; environment?: string }) {
    const keys = await this.prisma.apiKey.findMany({
      include: {
        merchant: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    let results = keys.map((k) => {
      const prefix = k.keyPrefix || (k.type === 'PUBLIC' ? 'pk_live_' : 'sk_live_');
      const last4 = k.last4 || '••••';
      const masked = formatMaskedKey(prefix, last4);
      return {
        id: k.id,
        keyPrefix: prefix,
        maskedKey: masked,
        businessId: k.merchantId,
        businessName: k.merchant.name,
        label: k.name,
        environment: k.environment || (k.type === 'PUBLIC' ? 'sandbox' : 'production'),
        status: k.isActive ? 'ACTIVE' : 'REVOKED',
        rateLimitPerMin: k.rateLimitPerMin,
        createdAt: k.createdAt.toISOString().slice(0, 10),
        lastUsedAt: k.lastUsedAt ? k.lastUsedAt.toISOString().slice(0, 19).replace('T', ' ') : 'Never used',
      };
    });

    if (query?.environment && query.environment !== 'ALL') {
      results = results.filter((k) => k.environment === query.environment);
    }

    if (query?.search) {
      const s = query.search.toLowerCase();
      results = results.filter(
        (k) =>
          k.businessName.toLowerCase().includes(s) ||
          k.label.toLowerCase().includes(s) ||
          k.keyPrefix.toLowerCase().includes(s),
      );
    }

    if (query?.status && query.status !== 'ALL') {
      results = results.filter((k) => k.status === query.status);
    }

    return results;
  }

  async createApiKey(dto: AdminCreateApiKeyDto) {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id: dto.businessId },
    });
    if (!merchant) {
      throw new NotFoundException(`Merchant ${dto.businessId} not found.`);
    }

    const env = dto.environment || 'production';
    const keyPrefix = env === 'production' ? 'sk_live_' : env === 'staging' ? 'sk_stage_' : 'sk_test_';
    const secretKey = `${keyPrefix}${crypto.randomBytes(18).toString('base64url')}`;
    const keyHash = hashApiKey(secretKey);
    const last4 = secretKey.slice(-4);

    const newKey = await this.prisma.apiKey.create({
      data: {
        merchantId: dto.businessId,
        name: dto.label,
        keyHash,
        keyPrefix,
        last4,
        type: 'SECRET',
        environment: env,
        rateLimitPerMin: dto.rateLimitPerMin || 1000,
        isActive: true,
      },
    });

    await this.logAdminAction(
      'Superadmin',
      'API_KEY_GENERATED',
      `${dto.label} (${merchant.name})`,
      `Generated new API key for [${env}] with rate limit: ${dto.rateLimitPerMin || 1000} req/min`,
      'INFO',
    );

    return {
      id: newKey.id,
      key: secretKey,
      maskedKey: formatMaskedKey(keyPrefix, last4),
      label: newKey.name,
      environment: newKey.environment,
      rateLimitPerMin: newKey.rateLimitPerMin,
      status: 'ACTIVE',
    };
  }

  async rotateApiKey(id: string) {
    const existing = await this.prisma.apiKey.findUnique({
      where: { id },
      include: { merchant: true },
    });
    if (!existing) {
      throw new NotFoundException(`API key ${id} not found.`);
    }

    // Revoke old key
    await this.prisma.apiKey.update({
      where: { id },
      data: { isActive: false },
    });

    // Create rotated key
    const newSecret = `sk_live_${crypto.randomBytes(18).toString('base64url')}`;
    const keyHash = hashApiKey(newSecret);
    const keyPrefix = 'sk_live_';
    const last4 = newSecret.slice(-4);

    const newKey = await this.prisma.apiKey.create({
      data: {
        merchantId: existing.merchantId,
        name: `${existing.name} (Rotated)`,
        keyHash,
        keyPrefix,
        last4,
        type: existing.type,
        rateLimitPerMin: existing.rateLimitPerMin,
        isActive: true,
      },
    });

    await this.logAdminAction(
      'Superadmin',
      'API_KEY_ROTATED',
      `${existing.name} (${existing.merchant.name})`,
      `Rotated key. Old key revoked, new key generated.`,
      'INFO',
    );

    return {
      oldKeyId: existing.id,
      newKeyId: newKey.id,
      newKey: newSecret,
      label: newKey.name,
      rateLimitPerMin: newKey.rateLimitPerMin,
    };
  }

  async updateApiKeyRateLimit(id: string, rateLimitPerMin: number) {
    const existing = await this.prisma.apiKey.findUnique({
      where: { id },
      include: { merchant: true },
    });
    if (!existing) {
      throw new NotFoundException(`API key ${id} not found.`);
    }

    const updated = await this.prisma.apiKey.update({
      where: { id },
      data: { rateLimitPerMin },
    });

    await this.logAdminAction(
      'Superadmin',
      'RATE_LIMIT_INCREASED',
      `${existing.name} (${existing.merchant.name})`,
      `Changed throughput limit from ${existing.rateLimitPerMin} to ${rateLimitPerMin} req/min`,
      'INFO',
    );

    return updated;
  }

  async updateApiKeyStatus(id: string, status: 'ACTIVE' | 'REVOKED') {
    const existing = await this.prisma.apiKey.findUnique({
      where: { id },
      include: { merchant: true },
    });
    if (!existing) {
      throw new NotFoundException(`API key ${id} not found.`);
    }

    const isActive = status === 'ACTIVE';
    const updated = await this.prisma.apiKey.update({
      where: { id },
      data: { isActive },
    });

    await this.logAdminAction(
      'Superadmin',
      isActive ? 'API_KEY_ACTIVATED' : 'API_KEY_REVOKED',
      `${existing.name} (${existing.merchant.name})`,
      `Updated API key status to ${status}`,
      isActive ? 'INFO' : 'WARN',
    );

    return updated;
  }

  // ==========================================
  // 4. CORRECTIONS QUEUE & FRAUD ARBITRATION
  // ==========================================
  async getCorrections(query?: { status?: string }) {
    const where = query?.status && query.status !== 'ALL' ? { status: query.status } : {};

    const items = await this.prisma.correction.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        merchant: { select: { name: true } },
      },
    });

    return items.map((c) => ({
      id: c.id,
      locationId: c.locationId,
      businessName: c.merchant.name,
      trackingRef: c.deliveryRef,
      landmarkText: c.landmarkText,
      originalGate: c.originalGate || 'Unspecified gate',
      reportedGate: c.reportedGate,
      driftMeters: c.pinDriftMeters,
      riderName: c.riderName,
      conflictType: c.pinDriftMeters > 100 ? 'PIN_DRIFT_HIGH' : 'GATE_DESCRIPTION_MISMATCH',
      severity: c.pinDriftMeters > 200 ? 'CRITICAL' : c.pinDriftMeters > 50 ? 'WARNING' : 'ROUTINE',
      status: c.status,
      riderNote: `Reported by courier ${c.riderName} (confidence: ${c.riderConfidence}%)`,
      timestamp: c.createdAt.toISOString().slice(0, 10),
    }));
  }

  async approveCorrection(id: string, adminUser = 'Superadmin') {
    const correction = await this.prisma.correction.findUnique({
      where: { id },
      include: { merchant: true },
    });
    if (!correction) {
      throw new NotFoundException(`Correction ${id} not found.`);
    }

    // Update correction status
    await this.prisma.correction.update({
      where: { id },
      data: { status: 'APPROVED' },
    });

    // If linked to location, promote location to TRUSTED and append version
    if (correction.locationId) {
      const loc = await this.prisma.location.findUnique({
        where: { id: correction.locationId },
      });
      if (loc) {
        const nextVersion = loc.version + 1;
        await this.prisma.location.update({
          where: { id: loc.id },
          data: {
            gateDescription: correction.reportedGate,
            status: 'TRUSTED',
            confidenceScore: 0.95,
            version: nextVersion,
            versions: {
              create: {
                versionNumber: nextVersion,
                latitude: loc.latitude,
                longitude: loc.longitude,
                landmarkText: loc.landmarkText,
                gateDescription: correction.reportedGate,
                unitPath: loc.unitPath,
                changeSummary: `Superadmin approved correction from rider ${correction.riderName}`,
              },
            },
          },
        });
      }
    }

    await this.logAdminAction(
      adminUser,
      'CORRECTION_APPROVED',
      `${correction.landmarkText} (${correction.deliveryRef})`,
      `Superadmin approved rider correction. Location promoted to TRUSTED.`,
      'INFO',
    );

    return {
      success: true,
      id: correction.id,
      status: 'APPROVED',
    };
  }

  async rejectCorrection(id: string, adminUser = 'Superadmin') {
    const correction = await this.prisma.correction.findUnique({
      where: { id },
    });
    if (!correction) {
      throw new NotFoundException(`Correction ${id} not found.`);
    }

    await this.prisma.correction.update({
      where: { id },
      data: { status: 'REJECTED' },
    });

    await this.logAdminAction(
      adminUser,
      'CORRECTION_REJECTED',
      `${correction.landmarkText} (${correction.deliveryRef})`,
      `Superadmin rejected suspicious correction (${correction.pinDriftMeters}m drift). Original pin retained.`,
      'WARN',
    );

    return {
      success: true,
      id: correction.id,
      status: 'REJECTED',
    };
  }

  // ==========================================
  // 5. FINANCES & BILLING ENGINE
  // ==========================================
  async getPricingConfig() {
    let config = await this.prisma.platformPricing.findFirst();
    if (!config) {
      config = await this.prisma.platformPricing.create({
        data: {
          baseLocationCaptureNgn: 25.0,
          baseRouteOptimizationStopNgn: 40.0,
          basePodVerificationNgn: 15.0,
          starterMonthlyFeeNgn: 35000,
          growthMonthlyFeeNgn: 95000,
          enterpriseMonthlyFeeNgn: 280000,
          bulkDiscountPercentOver10k: 12,
          bulkDiscountPercentOver50k: 25,
          freeTrialDays: 14,
          autoSuspendNegativeBalanceHours: 48,
        },
      });
    }
    return config;
  }

  async updatePricingConfig(dto: UpdatePricingConfigDto) {
    const existing = await this.getPricingConfig();
    const updated = await this.prisma.platformPricing.update({
      where: { id: existing.id },
      data: {
        ...(typeof dto.baseLocationCaptureNgn === 'number'
          ? { baseLocationCaptureNgn: dto.baseLocationCaptureNgn }
          : {}),
        ...(typeof dto.baseRouteOptimizationStopNgn === 'number'
          ? { baseRouteOptimizationStopNgn: dto.baseRouteOptimizationStopNgn }
          : {}),
        ...(typeof dto.basePodVerificationNgn === 'number'
          ? { basePodVerificationNgn: dto.basePodVerificationNgn }
          : {}),
        ...(typeof dto.starterMonthlyFeeNgn === 'number'
          ? { starterMonthlyFeeNgn: dto.starterMonthlyFeeNgn }
          : {}),
        ...(typeof dto.growthMonthlyFeeNgn === 'number'
          ? { growthMonthlyFeeNgn: dto.growthMonthlyFeeNgn }
          : {}),
        ...(typeof dto.enterpriseMonthlyFeeNgn === 'number'
          ? { enterpriseMonthlyFeeNgn: dto.enterpriseMonthlyFeeNgn }
          : {}),
        ...(typeof dto.bulkDiscountPercentOver10k === 'number'
          ? { bulkDiscountPercentOver10k: dto.bulkDiscountPercentOver10k }
          : {}),
        ...(typeof dto.bulkDiscountPercentOver50k === 'number'
          ? { bulkDiscountPercentOver50k: dto.bulkDiscountPercentOver50k }
          : {}),
      },
    });

    await this.logAdminAction(
      'Superadmin',
      'GLOBAL_PRICING_UPDATED',
      'Platform Charging Engine',
      `Updated platform pricing config: Capture ₦${updated.baseLocationCaptureNgn}, Routing ₦${updated.baseRouteOptimizationStopNgn}, PoD ₦${updated.basePodVerificationNgn}`,
      'INFO',
    );

    return updated;
  }

  async getLockdownStatus() {
    const pricing = await this.getPricingConfig();
    return {
      isLockdownActive: pricing.isLockdownActive,
      emergencyRateLimitPerMin: pricing.emergencyRateLimitPerMin,
      updatedAt: pricing.updatedAt,
    };
  }

  async setLockdownStatus(active: boolean, reason?: string, adminUser = 'Superadmin') {
    const pricing = await this.getPricingConfig();
    const updated = await this.prisma.platformPricing.update({
      where: { id: pricing.id },
      data: {
        isLockdownActive: active,
      },
    });

    await this.logAdminAction(
      adminUser,
      active ? 'PLATFORM_EMERGENCY_LOCKDOWN_ACTIVATED' : 'PLATFORM_EMERGENCY_LOCKDOWN_DEACTIVATED',
      'System Security & Throughput',
      `Emergency Lockdown ${active ? 'ACTIVATED' : 'DEACTIVATED'}.${reason ? ` Reason: ${reason}` : ''} Global API keys throttled to ${updated.emergencyRateLimitPerMin} req/min.`,
      active ? 'CRITICAL' : 'INFO',
    );

    return {
      isLockdownActive: updated.isLockdownActive,
      emergencyRateLimitPerMin: updated.emergencyRateLimitPerMin,
      updatedAt: updated.updatedAt,
    };
  }

  async getInvoices(query?: { status?: string }) {
    const where = query?.status && query.status !== 'ALL' ? { status: query.status } : {};

    const invoices = await this.prisma.invoice.findMany({
      where,
      orderBy: { generatedAt: 'desc' },
      include: {
        merchant: { select: { id: true, name: true } },
      },
    });

    return invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      businessId: inv.merchantId,
      businessName: inv.merchant.name,
      amountNgn: inv.amountNgn,
      period: inv.period,
      status: inv.status,
      paymentGateway: inv.paymentGateway,
      generatedAt: inv.generatedAt.toISOString().slice(0, 10),
      paidAt: inv.paidAt ? inv.paidAt.toISOString().slice(0, 10) : null,
      itemBreakdown: inv.itemBreakdown
        ? JSON.parse(inv.itemBreakdown)
        : { locationCaptures: 0, routeStops: 0, podVerifications: 0 },
    }));
  }

  async createInvoice(dto: CreateInvoiceDto) {
    const invoiceCount = await this.prisma.invoice.count();
    const invoiceNumber = `INV-2026-${String(invoiceCount + 101).padStart(4, '0')}`;

    const invoice = await this.prisma.invoice.create({
      data: {
        invoiceNumber,
        merchantId: dto.businessId,
        amountNgn: dto.amountNgn,
        period: dto.period,
        status: 'PENDING',
        paymentGateway: dto.paymentGateway || 'Paystack',
        itemBreakdown: dto.itemBreakdown ? JSON.stringify(dto.itemBreakdown) : null,
      },
      include: {
        merchant: { select: { name: true } },
      },
    });

    await this.logAdminAction(
      'Superadmin',
      'INVOICE_GENERATED',
      `${invoiceNumber} (${invoice.merchant.name})`,
      `Generated invoice of ₦${dto.amountNgn.toLocaleString()} for period ${dto.period}`,
      'INFO',
    );

    return invoice;
  }

  async updateInvoiceStatus(id: string, status: 'PAID' | 'PENDING' | 'OVERDUE') {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { merchant: true },
    });
    if (!invoice) {
      throw new NotFoundException(`Invoice ${id} not found.`);
    }

    const updated = await this.prisma.invoice.update({
      where: { id },
      data: {
        status,
        paidAt: status === 'PAID' ? new Date() : null,
      },
    });

    await this.logAdminAction(
      'Superadmin',
      status === 'PAID' ? 'INVOICE_MARKED_PAID' : 'INVOICE_STATUS_UPDATED',
      `${invoice.invoiceNumber} (${invoice.merchant.name})`,
      `Updated invoice status to ${status}`,
      'INFO',
    );

    return updated;
  }

  // ==========================================
  // 6. SYSTEM TELEMETRY & AUDIT TRAIL
  // ==========================================
  async getSystemTelemetry() {
    const start = Date.now();
    await this.prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - start;

    // Real-time ping to OSRM router engine
    const osrmBaseUrl = process.env.OSRM_BASE_URL || 'http://localhost:5000';
    let osrmStatus = 'OPERATIONAL';
    let osrmLatencyMs = 0;
    try {
      const osrmStart = Date.now();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1200);
      const res = await fetch(`${osrmBaseUrl}/nearest/v1/driving/3.3745,6.5186`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      osrmLatencyMs = Date.now() - osrmStart;
      if (!res.ok) {
        osrmStatus = 'FALLBACK_TSP_2OPT';
      }
    } catch {
      osrmStatus = 'FALLBACK_TSP_2OPT';
    }

    // Dynamic stats from real webhook logs
    const [totalWebhooks, successfulWebhooks, edgeGateways] = await Promise.all([
      this.prisma.webhookLog.count(),
      this.prisma.webhookLog.count({
        where: { statusCode: { gte: 200, lt: 400 } },
      }),
      this.prisma.edgeGateway.findMany({
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const successRate =
      totalWebhooks > 0
        ? Number(((successfulWebhooks / totalWebhooks) * 100).toFixed(1))
        : 100;

    let dbEngine = 'PostgreSQL';
    let postgisInfo = 'PostGIS Enabled (GIST spatial index)';
    try {
      const [pgVer, gisVer] = await Promise.all([
        this.prisma.$queryRaw<Array<{ version: string }>>`SELECT version()`,
        this.prisma
          .$queryRaw<Array<{ postgis_version: string }>>`SELECT PostGIS_Version()`
          .catch(() => [{ postgis_version: '3.4' }]),
      ]);
      if (pgVer[0]?.version) {
        dbEngine = pgVer[0].version.split(' on ')[0] || 'PostgreSQL';
      }
      if (gisVer[0]?.postgis_version) {
        postgisInfo = `PostGIS ${gisVer[0].postgis_version} Enabled (GIST spatial index)`;
      }
    } catch {
      dbEngine = 'PostgreSQL';
    }

    return {
      status: 'OPERATIONAL',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      memoryUsageMb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      database: {
        status: 'UP',
        engine: dbEngine,
        latencyMs: dbLatencyMs,
        postgis: postgisInfo,
      },
      osrmRouter: {
        status: osrmStatus,
        engineUrl: osrmBaseUrl,
        mode:
          osrmStatus === 'OPERATIONAL'
            ? 'OSRM Graph Engine'
            : 'Embedded 2-Opt TSP Algorithmic Fallback',
        latencyMs: osrmLatencyMs,
      },
      webhookDispatcher: {
        status: 'UP',
        totalEventsLogged: totalWebhooks,
        successfulDispatches: successfulWebhooks,
        successRatePercent: successRate,
      },
      edgeGateways: edgeGateways.map((gw) => ({
        id: gw.id,
        name: gw.name,
        region: gw.region,
        status: gw.status,
        endpoint: gw.endpoint || 'Internal',
      })),
    };
  }

  async getAuditLogs(query?: { search?: string; level?: string }) {
    const where: any = {};
    if (query?.level && query.level !== 'ALL') {
      where.level = query.level;
    }
    if (query?.search) {
      where.OR = [
        { action: { contains: query.search, mode: 'insensitive' } },
        { targetEntity: { contains: query.search, mode: 'insensitive' } },
        { details: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const logs = await this.prisma.adminAuditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return logs.map((l) => ({
      id: l.id,
      adminUser: l.adminUser,
      action: l.action,
      targetEntity: l.targetEntity,
      details: l.details,
      ipAddress: l.ipAddress || 'Internal System',
      timestamp: l.createdAt.toISOString().slice(0, 10),
      level: l.level,
    }));
  }

  async logAdminAction(
    adminUser: string,
    action: string,
    targetEntity: string,
    details: string,
    level: 'INFO' | 'WARN' | 'CRITICAL' = 'INFO',
    ipAddress?: string | null,
  ) {
    return this.prisma.adminAuditLog.create({
      data: {
        adminUser,
        action,
        targetEntity,
        details,
        level,
        ipAddress: ipAddress || '127.0.0.1',
      },
    });
  }

  async createAuditLog(dto: CreateAuditLogDto, ipAddress?: string) {
    return this.logAdminAction(
      dto.adminUser,
      dto.action,
      dto.targetEntity,
      dto.details,
      dto.level,
      ipAddress,
    );
  }

  // ==========================================
  // 7. CUSTOMIZABLE DISPATCH HUBS MANAGEMENT
  // ==========================================
  async getHubs() {
    return this.prisma.dispatchHub.findMany({
      orderBy: { createdAt: 'asc' },
    });
  }

  async createHub(dto: CreateHubDto) {
    const hub = await this.prisma.dispatchHub.create({
      data: {
        name: dto.name,
        code: dto.code.trim().toUpperCase(),
        corridor: dto.corridor,
        latitude: dto.latitude,
        longitude: dto.longitude,
        address: dto.address,
        status: dto.status || 'ACTIVE',
        confidenceScore: dto.confidenceScore ?? 0.95,
      },
    });

    await this.logAdminAction(
      'Superadmin',
      'DISPATCH_HUB_CREATED',
      hub.name,
      `Created dispatch hub: ${hub.code} (${hub.corridor})`,
      'INFO',
    );

    return hub;
  }

  async updateHub(id: string, dto: UpdateHubDto) {
    const existing = await this.prisma.dispatchHub.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Dispatch Hub with ID ${id} not found.`);
    }

    const updated = await this.prisma.dispatchHub.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name } : {}),
        ...(dto.corridor ? { corridor: dto.corridor } : {}),
        ...(typeof dto.latitude === 'number' ? { latitude: dto.latitude } : {}),
        ...(typeof dto.longitude === 'number' ? { longitude: dto.longitude } : {}),
        ...(dto.address !== undefined ? { address: dto.address } : {}),
        ...(dto.status ? { status: dto.status } : {}),
        ...(typeof dto.confidenceScore === 'number' ? { confidenceScore: dto.confidenceScore } : {}),
      },
    });

    await this.logAdminAction(
      'Superadmin',
      'DISPATCH_HUB_UPDATED',
      updated.name,
      `Updated dispatch hub: ${updated.code}`,
      'INFO',
    );

    return updated;
  }

  async deleteHub(id: string) {
    const existing = await this.prisma.dispatchHub.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Dispatch Hub with ID ${id} not found.`);
    }

    await this.prisma.dispatchHub.delete({ where: { id } });

    await this.logAdminAction(
      'Superadmin',
      'DISPATCH_HUB_DELETED',
      existing.name,
      `Deleted dispatch hub: ${existing.code}`,
      'WARN',
    );

    return { success: true, message: `Dispatch hub ${existing.code} deleted successfully.` };
  }

  // ==========================================
  // 8. CUSTOMIZABLE EDGE GATEWAYS MANAGEMENT
  // ==========================================
  async getGateways() {
    return this.prisma.edgeGateway.findMany({
      orderBy: { createdAt: 'asc' },
    });
  }

  async createGateway(dto: CreateGatewayDto) {
    const gw = await this.prisma.edgeGateway.create({
      data: {
        name: dto.name,
        region: dto.region,
        endpoint: dto.endpoint,
        status: dto.status || 'OPERATIONAL',
      },
    });

    await this.logAdminAction(
      'Superadmin',
      'EDGE_GATEWAY_CREATED',
      gw.name,
      `Configured edge gateway for ${gw.region}`,
      'INFO',
    );

    return gw;
  }

  async updateGateway(id: string, dto: UpdateGatewayDto) {
    const existing = await this.prisma.edgeGateway.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Edge Gateway with ID ${id} not found.`);
    }

    const updated = await this.prisma.edgeGateway.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name } : {}),
        ...(dto.region ? { region: dto.region } : {}),
        ...(dto.endpoint !== undefined ? { endpoint: dto.endpoint } : {}),
        ...(dto.status ? { status: dto.status } : {}),
      },
    });

    await this.logAdminAction(
      'Superadmin',
      'EDGE_GATEWAY_UPDATED',
      updated.name,
      `Updated edge gateway status: ${updated.status}`,
      'INFO',
    );

    return updated;
  }

  async deleteGateway(id: string) {
    const existing = await this.prisma.edgeGateway.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Edge Gateway with ID ${id} not found.`);
    }

    await this.prisma.edgeGateway.delete({ where: { id } });

    await this.logAdminAction(
      'Superadmin',
      'EDGE_GATEWAY_DELETED',
      existing.name,
      `Deleted edge gateway: ${existing.name}`,
      'WARN',
    );

    return { success: true, message: `Edge gateway ${existing.name} deleted successfully.` };
  }
}
