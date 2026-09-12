import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateDeliveryDto {
  @ApiProperty({
    description: "Partner's external tracking or order reference",
    example: 'ORD-98231',
  })
  @IsString()
  @IsNotEmpty({ message: 'Tracking reference is required.' })
  @MaxLength(64, { message: 'Tracking reference must be at most 64 characters.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  trackingReference!: string;

  @ApiPropertyOptional({
    description: 'Optional ID of an existing Landmaka location record',
    example: 'cmtrr1knl00055kuxrck70mac',
  })
  @IsString()
  @IsNotEmpty({ message: 'Location ID cannot be empty. Omit it if there is no linked location.' })
  @MaxLength(64)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  locationId?: string;

  @ApiPropertyOptional({
    description: 'Recipient full name',
    example: 'Dare Olatunji',
  })
  @IsString()
  @MaxLength(120)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  recipientName?: string;

  @ApiPropertyOptional({
    description: 'Recipient phone number',
    example: '+2348011223344',
  })
  @IsString()
  @Matches(/^\+?[0-9\s-]{7,20}$/, { message: 'Recipient phone must be a valid phone number.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  recipientPhone?: string;

  @ApiPropertyOptional({
    description: 'Whether this delivery is recorded as part of the pre-pilot baseline window',
    default: false,
  })
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @Type(() => Boolean)
  @IsBoolean()
  @IsOptional()
  isBaseline?: boolean = false;

  @ApiPropertyOptional({
    description: 'Special dispatch or package notes',
    example: 'Perishable item, deliver before 2pm',
  })
  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  notes?: string;
}
