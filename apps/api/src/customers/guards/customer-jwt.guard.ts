import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class CustomerJwtGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // 1. Check Bearer token in header
    let token: string | undefined;
    const authHeader = request.headers['authorization'];
    if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }

    // 2. Check customer token in cookie
    if (!token && request.cookies?.['lm_customer_token']) {
      token = request.cookies['lm_customer_token'];
    }

    if (!token) {
      throw new UnauthorizedException('Customer authentication required. Please sign in with phone or email.');
    }

    try {
      const payload = this.jwtService.verify(token);
      if (payload.role !== 'CUSTOMER' || !payload.sub || (payload.iss && payload.iss !== 'landmaka:customer')) {
        throw new UnauthorizedException('Invalid customer token.');
      }

      const customer = await this.prisma.customer.findUnique({
        where: { id: payload.sub },
      });

      if (!customer || !customer.isActive) {
        throw new UnauthorizedException('Customer account is suspended or not found.');
      }

      request.customer = customer;
      return true;
    } catch {
      throw new UnauthorizedException('Session expired or invalid. Please sign in again.');
    }
  }
}
