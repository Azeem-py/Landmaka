import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty } from 'class-validator';

export class RiderUpdateStatusDto {
  @ApiProperty({
    description: 'Updated delivery lifecycle state',
    enum: ['IN_TRANSIT', 'DISPATCHED'],
    example: 'IN_TRANSIT',
  })
  @IsNotEmpty()
  @IsIn(['IN_TRANSIT', 'DISPATCHED'])
  status: 'IN_TRANSIT' | 'DISPATCHED';
}
