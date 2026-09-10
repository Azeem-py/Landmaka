import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { DeliveryStatus } from '../../generated/prisma/client.js';

export class UpdateDeliveryDto {
  @ApiPropertyOptional({
    description: 'Current status in delivery lifecycle',
    enum: DeliveryStatus,
    example: DeliveryStatus.IN_TRANSIT,
  })
  @IsEnum(DeliveryStatus)
  @IsOptional()
  status?: DeliveryStatus;

  @ApiPropertyOptional({
    description: 'Updated recipient name',
    example: 'Chinedu Okafor',
  })
  @IsString()
  @MaxLength(120)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  recipientName?: string;

  @ApiPropertyOptional({
    description: 'Updated recipient contact phone number',
    example: '+2348020000000',
  })
  @IsString()
  @Matches(/^\+?[0-9\s-]{7,20}$/, { message: 'Recipient phone must be a valid phone number.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  recipientPhone?: string;

  @ApiPropertyOptional({
    description: 'Total number of phone calls made to find the address',
    example: 1,
  })
  @IsInt()
  @Min(0)
  @Max(50)
  @IsOptional()
  callAttempts?: number;

  @ApiPropertyOptional({
    description: 'Transit duration in minutes',
    example: 25,
  })
  @IsInt()
  @Min(0)
  @Max(1440)
  @IsOptional()
  transitDurationMinutes?: number;

  @ApiPropertyOptional({
    description: 'Rider or dispatcher notes',
    example: 'Rider assigned and en route to pickup hub.',
  })
  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  notes?: string;
}
