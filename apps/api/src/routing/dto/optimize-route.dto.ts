import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class RoutePointDto {
  @ApiProperty({
    description: 'Latitude of the point',
    example: 6.5954,
  })
  @IsLatitude()
  latitude!: number;

  @ApiProperty({
    description: 'Longitude of the point',
    example: 3.3431,
  })
  @IsLongitude()
  longitude!: number;

  @ApiPropertyOptional({
    description: 'Optional human-readable label or hub name',
    example: 'Ikeja Dispatch Hub',
  })
  @IsString()
  @MaxLength(120)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  label?: string;
}

export class RouteStopDto {
  @ApiProperty({
    description: 'Unique client identifier for this package/stop',
    example: 'pkg_001',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  id!: string;

  @ApiPropertyOptional({
    description: 'Optional reference to a stored Landmaka location ID',
    example: 'cm123abc456',
  })
  @IsString()
  @MaxLength(64)
  @IsOptional()
  locationId?: string;

  @ApiProperty({
    description: 'Latitude of delivery stop',
    example: 6.4474,
  })
  @IsLatitude()
  latitude!: number;

  @ApiProperty({
    description: 'Longitude of delivery stop',
    example: 3.4842,
  })
  @IsLongitude()
  longitude!: number;

  @ApiPropertyOptional({
    description: 'Optional label or customer name for this stop',
    example: 'Emeka Okonkwo - Lekki Drop',
  })
  @IsString()
  @MaxLength(120)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  label?: string;

  @ApiPropertyOptional({
    description: 'Delivery notes or landmark instructions for the rider',
    example: 'Opposite FCMB, black gate, Flat 4B',
  })
  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  notes?: string;
}

export class OptimizeRouteDto {
  @ApiProperty({
    description: 'Starting location (rider start position or warehouse/hub)',
    type: RoutePointDto,
  })
  @IsDefined({ message: 'Route origin is required.' })
  @ValidateNested()
  @Type(() => RoutePointDto)
  origin!: RoutePointDto;

  @ApiProperty({
    description: 'Set of stops to be visited in optimal order (FR5, FR6)',
    type: [RouteStopDto],
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'Select at least one stop to optimize.' })
  @ArrayMaxSize(50, { message: 'Route optimization supports at most 50 stops per request.' })
  @ValidateNested({ each: true })
  @Type(() => RouteStopDto)
  stops!: RouteStopDto[];

  @ApiPropertyOptional({
    description: 'Optional ending point if different from the last delivery stop',
    type: RoutePointDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => RoutePointDto)
  destination?: RoutePointDto;

  @ApiPropertyOptional({
    description: 'Whether the rider must return to the origin after completing all deliveries',
    default: false,
  })
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @Type(() => Boolean)
  @IsBoolean()
  @IsOptional()
  roundTrip?: boolean = false;
}
