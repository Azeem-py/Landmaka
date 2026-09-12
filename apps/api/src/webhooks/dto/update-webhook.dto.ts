import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsUrl, Matches, MaxLength } from 'class-validator';

export class UpdateWebhookDto {
  @ApiProperty({
    description: 'Partner destination HTTPS webhook URL',
    example: 'https://api.kwik.delivery/webhooks/landmaka',
  })
  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'Webhook URL must be a valid https:// URL.' })
  @Matches(/^https:\/\/.+/, { message: 'Webhook URL must use https://.' })
  @MaxLength(2048)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'Webhook URL is required.' })
  webhookUrl: string;
}
