import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { CustomersService } from './customers.service.js';
import { ResendEmailService } from './resend-email.service.js';
import { CustomersController } from './customers.controller.js';
import { MerchantB2B2CController } from './merchant-b2b2c.controller.js';
import { CustomerJwtGuard } from './guards/customer-jwt.guard.js';

const isProduction = process.env.NODE_ENV === 'production';
const customerJwtSecret =
  process.env.CUSTOMER_JWT_SECRET || process.env.JWT_SECRET;
if (
  isProduction &&
  (!customerJwtSecret ||
    customerJwtSecret === 'landmaka_jwt_secret_pilot_key_2026' ||
    customerJwtSecret === 'landmaka_customer_jwt_secret_pilot_2026')
) {
  throw new Error(
    'CRITICAL SECURITY CONFIGURATION ERROR: CUSTOMER_JWT_SECRET or JWT_SECRET environment variable is missing or insecure in production mode.',
  );
}

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    JwtModule.register({
      secret:
        customerJwtSecret || 'landmaka_customer_jwt_secret_pilot_2026',
      signOptions: {
        expiresIn: '30d',
        issuer: 'landmaka:customer',
        audience: 'landmaka:consumer',
      },
    }),
  ],
  controllers: [CustomersController, MerchantB2B2CController],
  providers: [CustomersService, CustomerJwtGuard, ResendEmailService],
  exports: [CustomersService, CustomerJwtGuard, ResendEmailService],
})
export class CustomersModule {}

