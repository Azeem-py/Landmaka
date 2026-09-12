import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  UnauthorizedException,
  BadRequestException,
  type ExecutionContext,
} from '@nestjs/common';
import { ApiKeyGuard } from './api-key.guard.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('ApiKeyGuard', () => {
  let guard: ApiKeyGuard;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      merchant: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
      },
      apiKey: {
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn().mockResolvedValue({ count: 1 }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
      platformPricing: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };

    const mockJwt = {
      verify: vi.fn(),
    };

    guard = new ApiKeyGuard(mockPrisma as PrismaService, mockJwt as any);
  });

  const createMockContext = (
    headers: Record<string, string> = {},
    query: Record<string, string> = {},
  ) => {
    const request: {
      headers: Record<string, string>;
      query: Record<string, string>;
      merchant?: unknown;
      user?: unknown;
    } = {
      headers,
      query,
    };

    return {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => ({
          setHeader: vi.fn(),
        }),
      }),
      getHandler: () => vi.fn(),
      getClass: () => vi.fn(),
    } as unknown as ExecutionContext;
  };

  it('should throw UnauthorizedException if x-api-key is missing', async () => {
    const context = createMockContext();
    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should throw BadRequestException if apiKey is passed in query parameters', async () => {
    const context = createMockContext({}, { apiKey: 'sk_live_query_leaked_key' });
    await expect(guard.canActivate(context)).rejects.toThrow(BadRequestException);
  });

  it('should attach merchant with BUSINESS role when valid API key is provided via header', async () => {
    const mockMerchant = {
      id: 'mer_123',
      name: 'Pilot Partner',
    };
    mockPrisma.apiKey.findFirst.mockResolvedValue({
      id: 'k1',
      merchantId: 'mer_123',
      merchant: mockMerchant,
      type: 'SECRET',
      rateLimitPerMin: 1000,
      isActive: true,
    });

    const context = createMockContext({ 'x-api-key': 'lm_test_key_pilot_01' });
    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    const req = context.switchToHttp().getRequest();
    expect(req.merchant).toEqual(mockMerchant);
    expect(req.user.role).toBe('BUSINESS');
    expect(req.user.isApiKey).toBe(true);
  });

  it('should throw 429 Too Many Requests when per-key rate limit is exceeded', async () => {
    const mockMerchant = { id: 'mer_123', name: 'Pilot Partner' };
    mockPrisma.apiKey.findFirst.mockResolvedValue({
      id: 'rate_limited_key',
      merchantId: 'mer_123',
      merchant: mockMerchant,
      type: 'SECRET',
      rateLimitPerMin: 2,
      isActive: true,
    });

    const context = createMockContext({ 'x-api-key': 'sk_live_rate_limit_test' });

    // 1st request -> OK
    await expect(guard.canActivate(context)).resolves.toBe(true);
    // 2nd request -> OK
    await expect(guard.canActivate(context)).resolves.toBe(true);
    // 3rd request -> 429 Too Many Requests!
    await expect(guard.canActivate(context)).rejects.toThrow(/Too Many Requests/);
  });
});
