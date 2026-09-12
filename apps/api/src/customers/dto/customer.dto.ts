import { IsString, IsNotEmpty, IsOptional, IsNumber, IsBoolean, IsEmail } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RequestOtpDto {
  @ApiProperty({ example: '+2348012345678', description: 'Customer phone number or email' })
  @IsString()
  @IsNotEmpty()
  identifier!: string;

  @ApiPropertyOptional({ example: 'phone', enum: ['phone', 'email'] })
  @IsOptional()
  @IsString()
  type?: 'phone' | 'email';

  @ApiPropertyOptional({ example: 'Adebayo Kolawole' })
  @IsOptional()
  @IsString()
  name?: string;
}

export class VerifyOtpDto {
  @ApiProperty({ example: '+2348012345678' })
  @IsString()
  @IsNotEmpty()
  identifier!: string;

  @ApiProperty({ example: '123456', description: '6-digit OTP code (mocked as 123456 for now)' })
  @IsString()
  @IsNotEmpty()
  code!: string;

  @ApiPropertyOptional({ example: 'Adebayo Kolawole' })
  @IsOptional()
  @IsString()
  name?: string;
}

export class CreateCustomerLocationDto {
  @ApiProperty({ example: 'Home', default: 'Home' })
  @IsString()
  @IsNotEmpty()
  label!: string;

  @ApiProperty({ example: 6.4474 })
  @IsNumber()
  latitude!: number;

  @ApiProperty({ example: 3.4842 })
  @IsNumber()
  longitude!: number;

  @ApiProperty({ example: 'Opposite FCMB Bank, off Admiralty Way, Lekki' })
  @IsString()
  @IsNotEmpty()
  landmarkText!: string;

  @ApiPropertyOptional({ example: 'Black sliding gate with golden lion knocker' })
  @IsOptional()
  @IsString()
  gateDescription?: string;

  @ApiPropertyOptional({ example: 'Flat 4B, 2nd floor on the right' })
  @IsOptional()
  @IsString()
  unitPath?: string;

  @ApiPropertyOptional({ example: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914' })
  @IsOptional()
  @IsString()
  photoUrl?: string;

  @ApiPropertyOptional({ example: 'Ring bell twice; call upon arrival at gate' })
  @IsOptional()
  @IsString()
  deliveryNotes?: string;

  @ApiPropertyOptional({ example: 'Adebayo Kolawole' })
  @IsOptional()
  @IsString()
  recipientName?: string;

  @ApiPropertyOptional({ example: '+2348012345678' })
  @IsOptional()
  @IsString()
  recipientPhone?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateCustomerLocationDto {
  @ApiPropertyOptional({ example: 'Work' })
  @IsOptional()
  @IsString()
  label?: string;

  @ApiPropertyOptional({ example: 6.4474 })
  @IsOptional()
  @IsNumber()
  latitude?: number;

  @ApiPropertyOptional({ example: 3.4842 })
  @IsOptional()
  @IsNumber()
  longitude?: number;

  @ApiPropertyOptional({ example: 'Updated landmark description' })
  @IsOptional()
  @IsString()
  landmarkText?: string;

  @ApiPropertyOptional({ example: 'Green gate with security man' })
  @IsOptional()
  @IsString()
  gateDescription?: string;

  @ApiPropertyOptional({ example: 'Penthouse' })
  @IsOptional()
  @IsString()
  unitPath?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deliveryNotes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class MerchantCustomerLookupDto {
  @ApiProperty({ example: '+2348012345678', description: 'Customer phone number to lookup' })
  @IsString()
  @IsNotEmpty()
  phoneNumber!: string;
}

export class MerchantRequestConsentDto {
  @ApiProperty({ example: '+2348012345678', description: 'Customer phone number' })
  @IsString()
  @IsNotEmpty()
  phoneNumber!: string;

  @ApiPropertyOptional({ example: 'customer@example.com', description: 'Email to send consent signing link' })
  @IsOptional()
  @IsEmail()
  customerEmail?: string;

  @ApiPropertyOptional({ example: 'Adebayo Kolawole' })
  @IsOptional()
  @IsString()
  customerName?: string;

  @ApiPropertyOptional({ example: 'Near Lekki Phase 1 Gate' })
  @IsOptional()
  @IsString()
  landmarkText?: string;

  @ApiPropertyOptional({ example: 'Black sliding gate' })
  @IsOptional()
  @IsString()
  gateDescription?: string;

  @ApiPropertyOptional({ example: 'Flat 2' })
  @IsOptional()
  @IsString()
  unitPath?: string;

  @ApiPropertyOptional({ example: 6.4474 })
  @IsOptional()
  @IsNumber()
  latitude?: number;

  @ApiPropertyOptional({ example: 3.4842 })
  @IsOptional()
  @IsNumber()
  longitude?: number;

  @ApiPropertyOptional({ example: 'Leave with security guard if unavailable' })
  @IsOptional()
  @IsString()
  deliveryNotes?: string;
}

export class MerchantVerifyConsentDto {
  @ApiProperty({ example: '+2348012345678' })
  @IsString()
  @IsNotEmpty()
  phoneNumber!: string;

  @ApiPropertyOptional({ example: '123456', description: 'Mocked OTP code' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({ example: 'lm_cns_abc123', description: 'Consent token from email invite' })
  @IsOptional()
  @IsString()
  consentToken?: string;

  @ApiPropertyOptional({ description: 'Specific customer location ID to bind to merchant order' })
  @IsOptional()
  @IsString()
  customerLocationId?: string;
}

export class SignConsentDto {
  @ApiProperty({ example: 'lm_cns_abc123' })
  @IsString()
  @IsNotEmpty()
  consentToken!: string;

  @ApiPropertyOptional({ example: 'Adebayo Kolawole' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({ example: 'Home' })
  @IsOptional()
  @IsString()
  label?: string;

  @ApiPropertyOptional({ example: 'Opposite FCMB Bank, off Admiralty Way' })
  @IsOptional()
  @IsString()
  landmarkText?: string;

  @ApiPropertyOptional({ example: 'Black sliding gate' })
  @IsOptional()
  @IsString()
  gateDescription?: string;

  @ApiPropertyOptional({ example: 'Flat 3B' })
  @IsOptional()
  @IsString()
  unitPath?: string;

  @ApiPropertyOptional({ example: 6.4474 })
  @IsOptional()
  @IsNumber()
  latitude?: number;

  @ApiPropertyOptional({ example: 3.4842 })
  @IsOptional()
  @IsNumber()
  longitude?: number;

  @ApiPropertyOptional({ example: 'Leave with security guard' })
  @IsOptional()
  @IsString()
  deliveryNotes?: string;
}
