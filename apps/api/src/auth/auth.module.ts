import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ApiKeyGuard } from './api-key.guard.js';
import { RolesGuard } from './roles.guard.js';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

const isProduction = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.JWT_SECRET;
if (isProduction && (!jwtSecret || jwtSecret === 'landmaka_jwt_secret_pilot_key_2026')) {
  throw new Error(
    'CRITICAL SECURITY CONFIGURATION ERROR: JWT_SECRET environment variable is missing or insecure in production mode. Set a strong secret to start.',
  );
}

@Module({
  imports: [
    PrismaModule,
    JwtModule.register({
      secret: jwtSecret || 'landmaka_jwt_secret_pilot_key_2026',
      signOptions: {
        expiresIn: '7d',
        issuer: 'landmaka:merchant',
        audience: 'landmaka:portal',
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, ApiKeyGuard, RolesGuard],
  exports: [AuthService, ApiKeyGuard, RolesGuard, JwtModule],
})
export class AuthModule {}

