import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class QueryCorrectionsDto {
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
    description: 'Filter by status: PENDING_REVIEW, ACCEPTED, or REJECTED',
    enum: ['PENDING_REVIEW', 'ACCEPTED', 'REJECTED'],
  })
  @IsOptional()
  @IsIn(['PENDING_REVIEW', 'ACCEPTED', 'REJECTED'], {
    message: 'Status must be PENDING_REVIEW, ACCEPTED, or REJECTED.',
  })
  status?: string;

  @ApiPropertyOptional({
    description: 'Filter by type: GATE_CONFLICT, PIN_DRIFT_ALERT, or CONFIRMATION',
    enum: ['GATE_CONFLICT', 'PIN_DRIFT_ALERT', 'CONFIRMATION'],
  })
  @IsOptional()
  @IsIn(['GATE_CONFLICT', 'PIN_DRIFT_ALERT', 'CONFIRMATION'], {
    message: 'Type must be GATE_CONFLICT, PIN_DRIFT_ALERT, or CONFIRMATION.',
  })
  type?: string;
}
