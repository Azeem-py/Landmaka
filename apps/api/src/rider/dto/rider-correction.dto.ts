import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class RiderCorrectionDto {
  @ApiProperty({
    description: 'Actual gate description or gate change observed on the ground',
    example: 'Gate painted silver with intercom, not black double gate.',
  })
  @IsNotEmpty({ message: 'Reported gate description is required.' })
  @IsString()
  reportedGate: string;

  @ApiPropertyOptional({
    description: 'Original gate description previously recorded in system',
    example: 'Black gate with spikes',
  })
  @IsOptional()
  @IsString()
  originalGate?: string;

  @ApiPropertyOptional({
    description: 'Estimated GPS pin drift in meters',
    default: 0,
    example: 45,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  pinDriftMeters?: number;

  @ApiPropertyOptional({
    description: 'Rider or courier name reporting correction',
    default: 'Ibrahim (Courier)',
    example: 'Ibrahim (Courier)',
  })
  @IsOptional()
  @IsString()
  riderName?: string;

  @ApiPropertyOptional({
    description: 'Rider confidence score percentage (0-100)',
    default: 85,
    example: 85,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  riderConfidence?: number;
}
