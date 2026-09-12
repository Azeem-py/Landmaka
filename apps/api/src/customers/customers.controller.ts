import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Res,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { CustomersService } from './customers.service.js';
import {
  RequestOtpDto,
  VerifyOtpDto,
  CreateCustomerLocationDto,
  UpdateCustomerLocationDto,
  SignConsentDto,
} from './dto/customer.dto.js';
import { CustomerJwtGuard } from './guards/customer-jwt.guard.js';
import { CurrentCustomer } from './decorators/current-customer.decorator.js';
import type { Customer } from '../generated/prisma/client.js';

@ApiTags('Landmaka Lite (Customer)')
@Controller('api/v1/customer')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  // --- Customer Authentication ---

  @Post('auth/request-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Request OTP code for customer login/registration',
    description: 'Generates a mocked 6-digit OTP code (123456) for seamless testing.',
  })
  async requestOtp(@Body() dto: RequestOtpDto) {
    return this.customersService.requestOtp(dto);
  }

  @Post('auth/verify-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify OTP code and authenticate customer',
    description: 'Verifies 6-digit OTP (use 123456 in demo mode) and returns JWT token.',
  })
  async verifyOtp(
    @Body() dto: VerifyOtpDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.customersService.verifyOtp(dto, res);
  }

  @Get('auth/me')
  @UseGuards(CustomerJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get logged-in customer profile and saved locations' })
  async getProfile(@CurrentCustomer() customer: Customer) {
    return this.customersService.getProfile(customer.id);
  }

  @Patch('auth/profile')
  @UseGuards(CustomerJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update customer personal profile' })
  async updateProfile(
    @CurrentCustomer() customer: Customer,
    @Body() data: { fullName?: string; email?: string },
  ) {
    return this.customersService.updateProfile(customer.id, data);
  }

  @Post('auth/logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout customer and clear session cookies' })
  async logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('lm_customer_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    });
    return { success: true, message: 'Logged out successfully.' };
  }

  // --- Saved Locations ---

  @Get('locations')
  @UseGuards(CustomerJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List customer saved delivery locations' })
  async getLocations(@CurrentCustomer() customer: Customer) {
    return this.customersService.getLocations(customer.id);
  }

  @Post('locations')
  @UseGuards(CustomerJwtGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a new saved delivery location' })
  async createLocation(
    @CurrentCustomer() customer: Customer,
    @Body() dto: CreateCustomerLocationDto,
  ) {
    return this.customersService.createLocation(customer.id, dto);
  }

  @Patch('locations/:id')
  @UseGuards(CustomerJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update an existing saved delivery location' })
  async updateLocation(
    @CurrentCustomer() customer: Customer,
    @Param('id') id: string,
    @Body() dto: UpdateCustomerLocationDto,
  ) {
    return this.customersService.updateLocation(customer.id, id, dto);
  }

  @Delete('locations/:id')
  @UseGuards(CustomerJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a saved delivery location' })
  async deleteLocation(
    @CurrentCustomer() customer: Customer,
    @Param('id') id: string,
  ) {
    return this.customersService.deleteLocation(customer.id, id);
  }

  // --- Consents Management ---

  @Get('consents')
  @UseGuards(CustomerJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List businesses that have consent to access customer locations' })
  async getConsents(@CurrentCustomer() customer: Customer) {
    return this.customersService.getConsents(customer.id);
  }

  @Post('consents/:id/revoke')
  @UseGuards(CustomerJwtGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke consent for a specific business' })
  async revokeConsent(
    @CurrentCustomer() customer: Customer,
    @Param('id') id: string,
  ) {
    return this.customersService.revokeConsent(customer.id, id);
  }

  // --- Email Consent Signing & Landmaka Activation Flow ---

  @Get('consent/:token')
  @ApiOperation({ summary: 'Fetch details of a pending business consent invitation' })
  async getConsentDetails(@Param('token') token: string) {
    return this.customersService.getConsentByToken(token);
  }

  @Post('consent/sign')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sign consent via email link and activate Landmaka Lite customer profile',
  })
  async signConsent(
    @Body() dto: SignConsentDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.customersService.signConsentByToken(dto, res);
  }

  // --- Public WhatsApp Delivery Pass ---

  @Get('pass/:token')
  @ApiOperation({ summary: 'View public delivery pass for riders and WhatsApp sharing' })
  async getDeliveryPass(@Param('token') token: string) {
    return this.customersService.getPublicPass(token);
  }
}
