import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { LocationStatus } from '../../generated/prisma/client.js';

export class UpdateLocationDto {
  @ApiPropertyOptional({
    description: 'Latitude coordinate of the location/compound',
    example: 6.4474,
  })
  @IsLatitude()
  @IsOptional()
  latitude?: number;

  @ApiPropertyOptional({
    description: 'Longitude coordinate of the location/compound',
    example: 3.4842,
  })
  @IsLongitude()
  @IsOptional()
  longitude?: number;

  @ApiPropertyOptional({
    description:
      'Freeform prominent landmark description near the destination (FR1)',
    example: 'Directly opposite FCMB Bank, off Admiralty Way, Lekki Phase 1',
  })
  @IsString()
  @IsNotEmpty({ message: 'Landmark description cannot be empty.' })
  @MaxLength(255)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  landmarkText?: string;

  @ApiPropertyOptional({
    description:
      'Structured physical entrance / gate description (e.g. gate color, security booth)',
    example: 'Black electric sliding gate with spikes, intercom on pillar',
  })
  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  gateDescription?: string;

  @ApiPropertyOptional({
    description:
      'Structured path/directions from entrance to unit/door (FR1)',
    example: 'Driveway on left, walk past car park to rear white duplex, Flat 4B',
  })
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  unitPath?: string;

  @ApiPropertyOptional({
    description:
      'URL of entrance/gate photo for visual identification (removes ambiguity)',
    example:
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
  })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }, { message: 'Photo must be a valid http(s) URL.' })
  @MaxLength(2048)
  @IsOptional()
  photoUrl?: string;

  @ApiPropertyOptional({
    description: 'Name of the recipient or point of contact at the location',
    example: 'Emeka Okonkwo',
  })
  @IsString()
  @MaxLength(120)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  contactName?: string;

  @ApiPropertyOptional({
    description:
      'Contact phone number for delivery updates or emergency clarification',
    example: '+2348033334444',
  })
  @IsString()
  @Matches(/^\+?[0-9\s-]{7,20}$/, { message: 'Contact phone must be a valid phone number.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  contactPhone?: string;

  @ApiPropertyOptional({
    description: 'Verification status of the location pin',
    enum: LocationStatus,
    example: LocationStatus.TRUSTED,
  })
  @IsEnum(LocationStatus)
  @IsOptional()
  status?: LocationStatus;

  @ApiPropertyOptional({
    description: 'Confidence score (0.0 to 1.0)',
    example: 0.95,
  })
  @IsNumber()
  @Min(0)
  @Max(1)
  @IsOptional()
  confidenceScore?: number;

  @ApiPropertyOptional({
    description: 'Summary of what changed in this version update',
    example: 'Updated gate description from rider feedback',
  })
  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  changeSummary?: string;
}
