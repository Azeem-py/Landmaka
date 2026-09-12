import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsNumber, Min } from 'class-validator';

export class RiderCompleteTaskDto {
  @ApiPropertyOptional({
    description: 'Customer delivery OTP (4-6 digits)',
    example: '4892',
  })
  @IsOptional()
  @IsString()
  otpCode?: string;

  @ApiPropertyOptional({
    description: 'Proof of delivery photo URL (e.g. gate or package handover)',
    example: '/uploads/pod_gate_1726123456.jpg',
  })
  @IsOptional()
  @IsString()
  podPhotoUrl?: string;

  @ApiPropertyOptional({
    description: 'Rider GPS latitude recorded at dropoff',
    example: 6.4474,
  })
  @IsOptional()
  @IsNumber()
  latitude?: number;

  @ApiPropertyOptional({
    description: 'Rider GPS longitude recorded at dropoff',
    example: 3.4731,
  })
  @IsOptional()
  @IsNumber()
  longitude?: number;

  @ApiPropertyOptional({
    description: 'Human-readable GPS geotag string',
    example: '6.4474° N, 3.4731° E',
  })
  @IsOptional()
  @IsString()
  geotag?: string;

  @ApiPropertyOptional({
    description: 'Total phone calls made by the rider to locate customer',
    default: 0,
    example: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  callAttempts?: number;

  @ApiPropertyOptional({
    description: 'Rider courier name',
    default: 'Ibrahim (Courier)',
    example: 'Ibrahim (Courier)',
  })
  @IsOptional()
  @IsString()
  riderName?: string;

  @ApiPropertyOptional({
    description: 'Courier vehicle identifier',
    default: 'Motorcycle TVS Neo XR',
    example: 'Motorcycle TVS Neo XR',
  })
  @IsOptional()
  @IsString()
  riderVehicle?: string;

  @ApiPropertyOptional({
    description: 'Additional delivery notes from the rider',
    example: 'Handed directly to recipient at Apartment 4B.',
  })
  @IsOptional()
  @IsString()
  notes?: string;
}
