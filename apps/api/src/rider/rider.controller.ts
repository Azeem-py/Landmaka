import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { RiderService } from './rider.service.js';
import { RiderCompleteTaskDto } from './dto/rider-complete-task.dto.js';
import { RiderFailTaskDto } from './dto/rider-fail-task.dto.js';
import { RiderCorrectionDto } from './dto/rider-correction.dto.js';
import { RiderUpdateStatusDto } from './dto/rider-update-status.dto.js';
import { UploadImageDto } from '../uploads/uploads.dto.js';

@ApiTags('Rider Cockpit & Courier Mobile')
@Controller('api/v1/rider')
export class RiderController {
  constructor(private readonly riderService: RiderService) {}

  @Get('tasks')
  @ApiOperation({
    summary: 'List active tasks for courier queue',
    description: 'Retrieves pending and in-transit delivery assignments for the mobile rider cockpit.',
  })
  async listActiveTasks(@Query('search') search?: string) {
    return this.riderService.listActiveTasks(search);
  }

  @Get('tasks/:id')
  @ApiOperation({
    summary: 'Get single courier delivery task',
    description: 'Fetches spatial navigation directions, entrance photos, and customer details by delivery ID or tracking reference.',
  })
  @ApiParam({ name: 'id', description: 'Delivery CUID or tracking reference (e.g. LM-GOURMET-9922)' })
  async getTask(@Param('id') id: string) {
    return this.riderService.getTask(id);
  }

  @Patch('tasks/:id/status')
  @ApiOperation({
    summary: 'Update task lifecycle state (e.g. start trip to IN_TRANSIT)',
  })
  @ApiParam({ name: 'id', description: 'Delivery CUID or tracking reference' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: RiderUpdateStatusDto,
  ) {
    return this.riderService.updateStatus(id, dto);
  }

  @Post('tasks/:id/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Complete delivery and certify Proof of Delivery (POD)',
    description: 'Validates customer OTP, captures entrance photo and GPS coordinates, generates tamper-proof SHA-256 certificate, and fires automated webhook.',
  })
  @ApiParam({ name: 'id', description: 'Delivery CUID or tracking reference' })
  async completeTask(
    @Param('id') id: string,
    @Body() dto: RiderCompleteTaskDto,
  ) {
    return this.riderService.completeTask(id, dto);
  }

  @Post('tasks/:id/fail')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Report delivery failure with reason and field notes',
  })
  @ApiParam({ name: 'id', description: 'Delivery CUID or tracking reference' })
  async failTask(
    @Param('id') id: string,
    @Body() dto: RiderFailTaskDto,
  ) {
    return this.riderService.failTask(id, dto);
  }

  @Post('tasks/:id/correction')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Submit gate or pin drift correction into operations audit queue',
  })
  @ApiParam({ name: 'id', description: 'Delivery CUID or tracking reference' })
  async submitCorrection(
    @Param('id') id: string,
    @Body() dto: RiderCorrectionDto,
  ) {
    return this.riderService.submitCorrection(id, dto);
  }

  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Upload photo evidence directly from courier device',
  })
  async uploadPhoto(@Body() dto: UploadImageDto) {
    return this.riderService.uploadPhoto(dto);
  }
}
