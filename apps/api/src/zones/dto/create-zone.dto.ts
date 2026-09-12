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

export class CreateZoneDto {
  @ApiProperty({
    description: 'Name of the pilot delivery zone',
    example: 'Lekki Phase 1 Pilot Zone',
  })
  @IsString()
  @IsNotEmpty({ message: 'Zone name is required.' })
  @MaxLength(120, { message: 'Zone name must be at most 120 characters.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name!: string;

  @ApiProperty({
    description: 'GeoJSON Polygon boundary coordinates string',
    example: '{"type":"Polygon","coordinates":[[[3.450,6.435],[3.495,6.435],[3.495,6.465],[3.450,6.465],[3.450,6.435]]]}',
  })
  @IsString()
  @IsNotEmpty({ message: 'Zone boundary GeoJSON is required.' })
  @Matches(/"type"\s*:\s*"Polygon"/, { message: 'Boundary must be a GeoJSON Polygon.' })
  @MaxLength(20000, { message: 'Boundary GeoJSON is too large.' })
  boundaryGeoJson!: string;

  @ApiPropertyOptional({
    description: 'Whether this zone is actively being used for the pilot',
    default: true,
  })
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @Type(() => Boolean)
  @IsBoolean()
  @IsOptional()
  isActive?: boolean = true;
}
