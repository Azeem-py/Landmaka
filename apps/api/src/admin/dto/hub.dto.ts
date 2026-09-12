import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateHubDto {
  @ApiProperty({ example: 'Surulere Central Dispatch Hub' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'HUB-LOS-SUR-01' })
  @IsString()
  @IsNotEmpty()
  code!: string;

  @ApiProperty({ example: 'Surulere / LOS' })
  @IsString()
  @IsNotEmpty()
  corridor!: string;

  @ApiProperty({ example: 6.5012 })
  @IsNumber()
  latitude!: number;

  @ApiProperty({ example: 3.3581 })
  @IsNumber()
  longitude!: number;

  @ApiPropertyOptional({ example: 'Adeniran Ogunsanya St, Surulere, Lagos' })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' })
  @IsEnum(['ACTIVE', 'INACTIVE'])
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ example: 0.95, default: 0.95 })
  @IsNumber()
  @IsOptional()
  confidenceScore?: number;
}

export class UpdateHubDto {
  @ApiPropertyOptional({ example: 'Surulere Central Dispatch Hub' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ example: 'Surulere / LOS' })
  @IsString()
  @IsOptional()
  corridor?: string;

  @ApiPropertyOptional({ example: 6.5012 })
  @IsNumber()
  @IsOptional()
  latitude?: number;

  @ApiPropertyOptional({ example: 3.3581 })
  @IsNumber()
  @IsOptional()
  longitude?: number;

  @ApiPropertyOptional({ example: 'Adeniran Ogunsanya St, Surulere, Lagos' })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE'] })
  @IsEnum(['ACTIVE', 'INACTIVE'])
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ example: 0.98 })
  @IsNumber()
  @IsOptional()
  confidenceScore?: number;
}

export class CreateGatewayDto {
  @ApiProperty({ example: 'Lagos Core Gateway (lag-core-01)' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'Lagos State / South-West' })
  @IsString()
  @IsNotEmpty()
  region!: string;

  @ApiPropertyOptional({ example: 'https://lag-core.landmaka.internal' })
  @IsString()
  @IsOptional()
  endpoint?: string;

  @ApiPropertyOptional({ enum: ['OPERATIONAL', 'DEGRADED', 'MAINTENANCE'], default: 'OPERATIONAL' })
  @IsEnum(['OPERATIONAL', 'DEGRADED', 'MAINTENANCE'])
  @IsOptional()
  status?: string;
}

export class UpdateGatewayDto {
  @ApiPropertyOptional({ example: 'Lagos Core Gateway (lag-core-01)' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ example: 'Lagos State / South-West' })
  @IsString()
  @IsOptional()
  region?: string;

  @ApiPropertyOptional({ example: 'https://lag-core.landmaka.internal' })
  @IsString()
  @IsOptional()
  endpoint?: string;

  @ApiPropertyOptional({ enum: ['OPERATIONAL', 'DEGRADED', 'MAINTENANCE'] })
  @IsEnum(['OPERATIONAL', 'DEGRADED', 'MAINTENANCE'])
  @IsOptional()
  status?: string;
}
