import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class QueryProofOfDeliveryDto {
  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100, { message: 'Limit must be at most 100.' })
  limit?: number = 20;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;

  @ApiPropertyOptional({
    description: 'Filter type: ALL, OTP, or FLAGGED',
    enum: ['ALL', 'OTP', 'FLAGGED'],
  })
  @IsOptional()
  @IsIn(['ALL', 'OTP', 'FLAGGED'], { message: 'Filter must be ALL, OTP, or FLAGGED.' })
  filterType?: string;

  @ApiPropertyOptional({
    description: 'Search string across tracking reference, recipient, landmark, or rider',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  search?: string;
}
