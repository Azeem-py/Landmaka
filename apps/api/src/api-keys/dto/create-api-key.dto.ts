import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateApiKeyDto {
  @ApiProperty({
    description: 'Human-readable key description',
    example: 'Pilot Mobile App Key',
  })
  @IsString()
  @IsNotEmpty({ message: 'Key name is required.' })
  @MaxLength(80, { message: 'Key name must be at most 80 characters.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name: string;

  @ApiPropertyOptional({
    description: 'Key type (SECRET or PUBLIC)',
    enum: ['SECRET', 'PUBLIC'],
    default: 'SECRET',
  })
  @IsOptional()
  @IsIn(['SECRET', 'PUBLIC'], { message: 'Type must be SECRET or PUBLIC.' })
  type?: 'SECRET' | 'PUBLIC';

  @ApiPropertyOptional({
    description: 'Max allowed requests per minute (FR15)',
    example: 1000,
    default: 1000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(10)
  @Max(10000, { message: 'Rate limit must be at most 10000 requests per minute.' })
  rateLimitPerMin?: number;
}
