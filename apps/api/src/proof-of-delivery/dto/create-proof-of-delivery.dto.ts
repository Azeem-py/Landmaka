import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateProofOfDeliveryDto {
  @ApiProperty({
    description: 'Unique delivery tracking code',
    example: 'KWK-LOS-9922',
  })
  @IsString()
  @IsNotEmpty({ message: 'Tracking reference is required.' })
  @MaxLength(64)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  trackingReference: string;

  @ApiProperty({
    description: 'Name of the parcel recipient',
    example: 'Chinedu Okafor',
  })
  @IsString()
  @IsNotEmpty({ message: 'Recipient name is required.' })
  @MaxLength(120)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  recipientName: string;

  @ApiProperty({
    description: 'Verified landmark / drop-off destination',
    example: 'Opposite TotalEnergies, Admiralty Way, Lekki Phase 1',
  })
  @IsString()
  @IsNotEmpty({ message: 'Landmark is required.' })
  @MaxLength(255)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  landmarkText: string;

  @ApiPropertyOptional({
    description: 'Physical gate description or compound access note',
    example: 'Black security gate with intercom buzzer',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  gateDescription?: string;

  @ApiProperty({
    description: 'Drop-off GPS latitude coordinate',
    example: 6.4474,
  })
  @Type(() => Number)
  @IsLatitude({ message: 'Latitude must be between -90 and 90.' })
  latitude: number;

  @ApiProperty({
    description: 'Drop-off GPS longitude coordinate',
    example: 3.4731,
  })
  @Type(() => Number)
  @IsLongitude({ message: 'Longitude must be between -180 and 180.' })
  longitude: number;

  @ApiPropertyOptional({
    description: 'Formatted GPS coordinate geotag string',
    example: '6.4474° N, 3.4731° E',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  geotag?: string;

  @ApiPropertyOptional({
    description: 'Customer 4-digit drop-off verification OTP',
    example: '7712',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4,8}$/, { message: 'OTP must be 4–8 digits.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  otpCode?: string;

  @ApiPropertyOptional({
    description: 'Number of phone calls courier attempted prior to drop-off',
    example: 0,
    default: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(50)
  callAttempts?: number;

  @ApiPropertyOptional({
    description: 'URL of geostamped entrance or parcel photo',
    example: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=400',
  })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }, { message: 'Photo must be a valid http(s) URL.' })
  @MaxLength(2048)
  podPhotoUrl?: string;

  @ApiPropertyOptional({
    description: 'Courier / rider name',
    example: 'Emeka Nwosu',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  riderName?: string;

  @ApiPropertyOptional({
    description: 'Courier delivery vehicle model',
    example: 'TVS Neo XR',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  riderVehicle?: string;
}
