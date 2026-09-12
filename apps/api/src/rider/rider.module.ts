import { Module } from '@nestjs/common';
import { RiderController } from './rider.controller.js';
import { RiderService } from './rider.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { WebhooksModule } from '../webhooks/webhooks.module.js';
import { UploadsModule } from '../uploads/uploads.module.js';

@Module({
  imports: [PrismaModule, WebhooksModule, UploadsModule],
  controllers: [RiderController],
  providers: [RiderService],
  exports: [RiderService],
})
export class RiderModule {}
