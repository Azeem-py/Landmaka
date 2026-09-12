import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateCorrectionDto {
  @ApiProperty({
    description: 'Delivery tracking reference code',
    example: 'KWK-LOS-9924',
  })
  @IsString()
  @IsNotEmpty({ message: 'Delivery reference is required.' })
  @MaxLength(64)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  deliveryRef: string;

  @ApiPropertyOptional({
    description: 'Target location ID if known',
    example: 'loc_lag_004',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  locationId?: string;

  @ApiProperty({
    description: 'Landmark / area text',
    example: 'Ikeja GRA (Behind Zenith Bank, Isaac John St)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Landmark is required.' })
  @MaxLength(255)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  landmarkText: string;

  @ApiPropertyOptional({
    description: 'Original recorded gate description',
    example: 'Black gate with spike fence',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  originalGate?: string;

  @ApiProperty({
    description: 'Rider reported gate description or correction note',
    example: 'Blue gate. Small tailor shop right beside gate entrance',
  })
  @IsString()
  @IsNotEmpty({ message: 'Reported gate description is required.' })
  @MaxLength(500)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  reportedGate: string;

  @ApiPropertyOptional({
    description: 'Meters of pin drift between recorded and actual gate',
    example: 45,
    default: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000, { message: 'Pin drift must be at most 100000 meters.' })
  pinDriftMeters?: number;

  @ApiProperty({
    description: 'Rider or reporting courier name',
    example: 'Sunday Oladipo',
  })
  @IsString()
  @IsNotEmpty({ message: 'Rider name is required.' })
  @MaxLength(120)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  riderName: string;

  @ApiPropertyOptional({
    description: 'Rider confidence score percentage (0-100)',
    example: 85,
    default: 80,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  riderConfidence?: number;

  @ApiPropertyOptional({
    description: 'Correction type (GATE_CONFLICT, PIN_DRIFT_ALERT, CONFIRMATION)',
    enum: ['GATE_CONFLICT', 'PIN_DRIFT_ALERT', 'CONFIRMATION'],
  })
  @IsOptional()
  @IsIn(['GATE_CONFLICT', 'PIN_DRIFT_ALERT', 'CONFIRMATION'], {
    message: 'Type must be GATE_CONFLICT, PIN_DRIFT_ALERT, or CONFIRMATION.',
  })
  type?: 'GATE_CONFLICT' | 'PIN_DRIFT_ALERT' | 'CONFIRMATION';
}
