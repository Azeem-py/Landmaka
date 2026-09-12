import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateApiKeyDto } from './dto/create-api-key.dto.js';
import {
  generateApiKey,
  formatMaskedKey,
} from '../common/utils/api-key-crypto.util.js';

@Injectable()
export class ApiKeysService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(merchantId: string) {
    const keys = await this.prisma.apiKey.findMany({
      where: { merchantId, isActive: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        last4: true,
        type: true,
        rateLimitPerMin: true,
        isActive: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });

    const items = keys.map((k) => {
      const prefix =
        k.keyPrefix || (k.type === 'PUBLIC' ? 'pk_live_' : 'sk_live_');
      const last4 = k.last4 || '••••';
      const maskedKey = formatMaskedKey(prefix, last4);

      return {
        id: k.id,
        name: k.name,
        keyPrefix: prefix,
        last4,
        maskedKey,
        // Masked key returned for safety; raw secret is never revealed after creation
        key: maskedKey,
        type: k.type,
        rateLimitPerMin: k.rateLimitPerMin,
        isActive: k.isActive,
        createdAt: k.createdAt,
        lastUsedAt: k.lastUsedAt,
      };
    });

    return {
      items,
      total: items.length,
    };
  }

  async create(merchantId: string, dto: CreateApiKeyDto) {
    const keyType = dto.type === 'PUBLIC' ? 'PUBLIC' : 'SECRET';
    const keyGen = generateApiKey(keyType);

    const created = await this.prisma.apiKey.create({
      data: {
        merchantId,
        name: dto.name.trim(),
        keyHash: keyGen.keyHash,
        keyPrefix: keyGen.keyPrefix,
        last4: keyGen.last4,
        type: keyType,
        rateLimitPerMin: dto.rateLimitPerMin || 1000,
        isActive: true,
      },
    });

    return {
      success: true,
      message:
        'API Key generated successfully. Please copy your key now; you will not be able to see the full secret again.',
      key: {
        id: created.id,
        name: created.name,
        rawKey: keyGen.rawKey, // Shown once upon creation
        key: keyGen.rawKey,
        keyPrefix: keyGen.keyPrefix,
        last4: keyGen.last4,
        maskedKey: keyGen.maskedKey,
        type: created.type,
        rateLimitPerMin: created.rateLimitPerMin,
        isActive: created.isActive,
        createdAt: created.createdAt,
      },
    };
  }

  async revoke(merchantId: string, id: string) {
    const key = await this.prisma.apiKey.findFirst({
      where: { id, merchantId },
    });

    if (!key) {
      throw new NotFoundException(`API Key ${id} not found.`);
    }

    const updated = await this.prisma.apiKey.update({
      where: { id },
      data: { isActive: false },
    });

    return {
      success: true,
      message: 'API Key revoked successfully.',
      key: {
        id: updated.id,
        name: updated.name,
        type: updated.type,
        isActive: updated.isActive,
      },
    };
  }
}
