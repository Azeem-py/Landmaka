import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { LocationsModule } from './locations/locations.module.js';
import { RoutingModule } from './routing/routing.module.js';
import { DeliveriesModule } from './deliveries/deliveries.module.js';
import { MetricsModule } from './metrics/metrics.module.js';
import { ZonesModule } from './zones/zones.module.js';
import { ProofOfDeliveryModule } from './proof-of-delivery/proof-of-delivery.module.js';
import { CorrectionsModule } from './corrections/corrections.module.js';
import { ApiKeysModule } from './api-keys/api-keys.module.js';
import { WebhooksModule } from './webhooks/webhooks.module.js';
import { AdminModule } from './admin/admin.module.js';
import { UploadsModule } from './uploads/uploads.module.js';
import { CustomersModule } from './customers/customers.module.js';
import { RiderModule } from './rider/rider.module.js';

import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: Number(process.env.THROTTLE_TTL) || 60000,
        limit: Number(process.env.THROTTLE_LIMIT) || 120,
      },
    ]),
    PrismaModule,
    AuthModule,
    LocationsModule,
    RoutingModule,
    DeliveriesModule,
    MetricsModule,
    ZonesModule,
    ProofOfDeliveryModule,
    CorrectionsModule,
    ApiKeysModule,
    WebhooksModule,
    AdminModule,
    UploadsModule,
    CustomersModule,
    RiderModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
