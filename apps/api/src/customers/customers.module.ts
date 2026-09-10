import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { CustomersService } from './customers.service.js';
import { CustomersController } from './customers.controller.js';
import { MerchantB2B2CController } from './merchant-b2b2c.controller.js';
import { CustomerJwtGuard } from './guards/customer-jwt.guard.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'landmaka_jwt_secret_pilot_key_2026',
      signOptions: { expiresIn: '30d' },
    }),
  ],
  controllers: [CustomersController, MerchantB2B2CController],
  providers: [CustomersService, CustomerJwtGuard],
  exports: [CustomersService, CustomerJwtGuard],
})
export class CustomersModule {}
