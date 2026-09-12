import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export enum DeliveryFailureReasonEnum {
  COULD_NOT_LOCATE_ADDRESS = 'COULD_NOT_LOCATE_ADDRESS',
  CUSTOMER_UNREACHABLE = 'CUSTOMER_UNREACHABLE',
  CUSTOMER_UNAVAILABLE = 'CUSTOMER_UNAVAILABLE',
  RESTRICTED_ACCESS_GATE = 'RESTRICTED_ACCESS_GATE',
  OTHER = 'OTHER',
}

export class RiderFailTaskDto {
  @ApiProperty({
    description: 'Specific reason for delivery failure',
    enum: DeliveryFailureReasonEnum,
    example: 'RESTRICTED_ACCESS_GATE',
  })
  @IsNotEmpty({ message: 'Failure reason is required.' })
  @IsEnum(DeliveryFailureReasonEnum, {
    message: 'Invalid failure reason.',
  })
  failureReason: DeliveryFailureReasonEnum;

  @ApiPropertyOptional({
    description: 'Additional notes or field feedback from the rider',
    example: 'Estate security denied entry without resident gate code.',
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Number of calls made by courier before failing',
    default: 1,
    example: 2,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  callAttempts?: number;
}
