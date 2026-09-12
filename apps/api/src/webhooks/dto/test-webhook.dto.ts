import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsUrl, MaxLength } from 'class-validator';

const SUBSCRIBED_EVENTS = [
  'delivery.assigned',
  'delivery.en_route',
  'delivery.delivered',
  'delivery.failed',
];

export class TestWebhookDto {
  @ApiPropertyOptional({
    description: 'Event type to simulate',
    example: 'delivery.delivered',
    default: 'delivery.delivered',
  })
  @IsOptional()
  @IsIn(SUBSCRIBED_EVENTS, { message: 'Event must be a subscribed delivery lifecycle event.' })
  event?: string = 'delivery.delivered';

  @ApiPropertyOptional({
    description: 'Custom override endpoint URL for testing',
  })
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'Test endpoint must be a valid https:// URL.' })
  @MaxLength(2048)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  endpoint?: string;

  @ApiPropertyOptional({
    description: 'Custom payload data to dispatch with the webhook event',
  })
  @IsOptional()
  customPayload?: Record<string, any>;
}
