import {
  Injectable,
  CanActivate,
  type ExecutionContext,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashApiKey } from '../common/utils/api-key-crypto.util.js';
import {
  API_KEY_TYPE_KEY,
  type ApiKeyTypeRequirement,
} from './require-api-key-type.decorator.js';

interface RateLimitWindow {
  count: number;
  resetTime: number;
}

/**
 * In-memory sliding window cache for single pilot node.
 * Bounded with automatic expired entry pruning to prevent unbounded memory growth.
 * NOTE FOR HORIZONTAL SCALING: In a multi-instance or clustered production deployment,
 * replace this in-memory Map with a centralized Redis token bucket / sliding window
 * store (e.g. ioredis / @nestjs/throttler-storage-redis).
 */
const MAX_RATE_LIMIT_WINDOWS = 10000;
const keyRateLimitWindows = new Map<string, RateLimitWindow>();

function pruneRateLimitWindows(now: number): void {
  if (keyRateLimitWindows.size > MAX_RATE_LIMIT_WINDOWS) {
    for (const [key, windowRecord] of keyRateLimitWindows.entries()) {
      if (now >= windowRecord.resetTime) {
        keyRateLimitWindows.delete(key);
      }
    }
  }
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    @Optional() private readonly reflector?: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // 1. Reject API keys passed in URL query parameters (Critical Fix #4)
    if (request.query?.apiKey || request.query?.api_key) {
      throw new BadRequestException(
        'Passing API keys in URL query parameters is forbidden for security. Please provide the key via the "x-api-key" HTTP header.',
      );
    }

    const apiKey = request.headers['x-api-key'];

    if (apiKey && typeof apiKey === 'string') {
      const trimmedKey = apiKey.trim();
      const hashedKey = hashApiKey(trimmedKey);

      // Look up strictly by SHA-256 keyHash
      const keyRecord = await this.prisma.apiKey.findFirst({
        where: {
          keyHash: hashedKey,
          isActive: true,
        },
        include: { merchant: true },
      });

      if (!keyRecord || !keyRecord.merchant) {
        throw new UnauthorizedException(
          'Invalid API key. Please check your partner credentials.',
        );
      }

      const merchant = keyRecord.merchant;
      const keyType: 'SECRET' | 'PUBLIC' =
        (keyRecord.type as 'SECRET' | 'PUBLIC') ||
        (trimmedKey.startsWith('pk_') ? 'PUBLIC' : 'SECRET');

      // Check key type requirement (e.g. SECRET required for write/mutate endpoints)
      const requiredType = this.reflector?.getAllAndOverride<ApiKeyTypeRequirement>(
        API_KEY_TYPE_KEY,
        [context.getHandler(), context.getClass()],
      );

      if (requiredType === 'SECRET' && keyType !== 'SECRET') {
        throw new ForbiddenException(
          'This endpoint requires a secret API key (sk_live_...). Public client keys cannot access this resource.',
        );
      }

      // Update lastUsedAt asynchronously without blocking request
      this.prisma.apiKey
        .update({
          where: { id: keyRecord.id },
          data: { lastUsedAt: new Date() },
        })
        .catch(() => {});

      // Check emergency lockdown policy and effective rate limit
      const pricing = await this.prisma.platformPricing.findFirst({
        select: { isLockdownActive: true, emergencyRateLimitPerMin: true },
      });

      const isLockdown = Boolean(pricing?.isLockdownActive);
      const effectiveRateLimit = isLockdown
        ? (pricing?.emergencyRateLimitPerMin || 60)
        : (keyRecord.rateLimitPerMin || 1000);

      const now = Date.now();
      pruneRateLimitWindows(now);
      const windowKey = `${keyRecord.id}`;
      let windowRecord = keyRateLimitWindows.get(windowKey);

      if (!windowRecord || now >= windowRecord.resetTime) {
        windowRecord = { count: 1, resetTime: now + 60000 };
        keyRateLimitWindows.set(windowKey, windowRecord);
      } else {
        windowRecord.count += 1;
      }

      const remaining = Math.max(0, effectiveRateLimit - windowRecord.count);
      const resetSeconds = Math.ceil((windowRecord.resetTime - now) / 1000);

      const res = context.switchToHttp().getResponse();
      if (res && typeof res.setHeader === 'function') {
        res.setHeader('X-RateLimit-Limit', effectiveRateLimit.toString());
        res.setHeader('X-RateLimit-Remaining', remaining.toString());
        res.setHeader('X-RateLimit-Reset', resetSeconds.toString());
        if (isLockdown) {
          res.setHeader('X-Platform-Lockdown', 'active');
        }
      }

      if (windowRecord.count > effectiveRateLimit) {
        if (res && typeof res.setHeader === 'function') {
          res.setHeader('Retry-After', resetSeconds.toString());
        }
        throw new HttpException(
          `Too Many Requests: Rate limit of ${effectiveRateLimit} req/min exceeded.${isLockdown ? ' Emergency platform lockdown is active.' : ''}`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      request.merchant = merchant;
      // Scoped API identity with BUSINESS role (never admin)
      request.user = {
        id: `key_${keyRecord.id}`,
        merchantId: merchant.id,
        role: 'BUSINESS',
        keyType,
        isApiKey: true,
      };
      return true;
    }

    // 2. Check for HTTP-only access_token cookie or Bearer authorization header
    const token =
      request.cookies?.access_token ||
      (request.headers.authorization?.startsWith('Bearer ')
        ? request.headers.authorization.split(' ')[1]
        : null);

    if (token) {
      try {
        const payload = this.jwtService.verify(token, {
          issuer: 'landmaka:merchant',
        });
        if (payload?.sub) {
          const user = await this.prisma.user.findUnique({
            where: { id: payload.sub },
            include: { merchant: true },
          });

          if (user && !user.deletedAt) {
            request.user = user;
            if (user.merchant) {
              request.merchant = user.merchant;
            }
            return true;
          }
        }
      } catch {
        // Invalid or expired token, fall through to error
      }
    }

    throw new UnauthorizedException(
      'Missing or invalid authentication. Provide x-api-key header or valid access cookie.',
    );
  }
}
