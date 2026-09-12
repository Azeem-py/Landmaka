import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiSecurity,
} from '@nestjs/swagger';
import { CustomersService } from './customers.service.js';
import {
  MerchantCustomerLookupDto,
  MerchantRequestConsentDto,
  MerchantVerifyConsentDto,
} from './dto/customer.dto.js';
import { ApiKeyGuard } from '../auth/api-key.guard.js';
import { RequireApiKeyType } from '../auth/require-api-key-type.decorator.js';
import { CurrentMerchant } from '../auth/current-merchant.decorator.js';
import type { Merchant } from '../generated/prisma/client.js';

@ApiTags('Merchant B2B2C Network')
@ApiSecurity('x-api-key')
@UseGuards(ApiKeyGuard)
@RequireApiKeyType('SECRET')
@Controller('api/v1/merchants/b2b2c')
export class MerchantB2B2CController {
  constructor(private readonly customersService: CustomersService) {}

  @Post('lookup')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Lookup customer Landmaka profile by phone number (FR-B2B2C-1)',
    description:
      'Checks if customer exists in the Landmaka Lite network. Returns privacy-masked preview and location labels.',
  })
  async lookup(
    @CurrentMerchant() merchant: Merchant,
    @Body() dto: MerchantCustomerLookupDto,
  ) {
    return this.customersService.merchantLookup(merchant.id, dto);
  }

  @Post('request-consent')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Register customer via business & send email consent invitation (FR-B2B2C-2)',
    description:
      'Allows any business using Landmaka API to register a customer during order intake. Sends an email with magic consent link. When customer signs, account is created and data is shared without stress.',
  })
  async requestConsent(
    @CurrentMerchant() merchant: Merchant,
    @Body() dto: MerchantRequestConsentDto,
  ) {
    return this.customersService.merchantRequestConsent(merchant.id, dto);
  }

  @Post('verify-consent')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify customer consent via OTP or token at checkout (FR-B2B2C-3)',
    description:
      'Binds the verified customer location to the merchant workspace, creating a high-confidence delivery stop.',
  })
  async verifyConsent(
    @CurrentMerchant() merchant: Merchant,
    @Body() dto: MerchantVerifyConsentDto,
  ) {
    return this.customersService.merchantVerifyConsent(merchant.id, dto);
  }

  @Get('consents')
  @ApiOperation({
    summary: 'List customer consents granted to this business',
    description: 'Retrieves all active and historical customer consents granted to the merchant.',
  })
  async listConsents(@CurrentMerchant() merchant: Merchant) {
    return this.customersService.getMerchantConsents(merchant.id);
  }
}
