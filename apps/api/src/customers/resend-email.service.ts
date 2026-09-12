import { Injectable, Logger } from '@nestjs/common';

export interface SendEmailResult {
  success: boolean;
  id?: string;
  error?: string;
}

@Injectable()
export class ResendEmailService {
  private readonly logger = new Logger(ResendEmailService.name);

  private get apiKey(): string {
    return process.env.RESEND_API_KEY || '';
  }

  private get fromAddress(): string {
    return (
      process.env.RESEND_FROM_EMAIL ||
      'Landmaka <auth@landmaka.devazeem.cv>'
    );
  }

  /**
   * Dispatches a customer OTP verification email via Resend.
   */
  async sendOtpEmail(to: string, otpCode: string): Promise<SendEmailResult> {
    const trimmedTo = to.trim().toLowerCase();
    if (!this.apiKey) {
      this.logger.warn('[Resend] Skipping OTP email: RESEND_API_KEY not configured.');
      return { success: false, error: 'RESEND_API_KEY not configured.' };
    }
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.fromAddress,
          to: [trimmedTo],
          subject: `${otpCode} is your Landmaka verification code`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; background-color: #020617; color: #f8fafc; border-radius: 16px; border: 1px solid #1e293b;">
              <div style="text-align: center; margin-bottom: 24px;">
                <div style="display: inline-block; width: 44px; height: 44px; line-height: 44px; border-radius: 12px; background-color: #059669; color: #ffffff; font-size: 22px; font-weight: bold;">
                  LM
                </div>
                <h1 style="font-size: 20px; font-weight: 700; color: #ffffff; margin: 12px 0 4px 0;">Landmaka</h1>
                <p style="font-size: 12px; color: #94a3b8; margin: 0;">Precision Last-Mile Logistics Infrastructure</p>
              </div>

              <div style="background-color: #0f172a; border-radius: 12px; padding: 24px; text-align: center; border: 1px solid #334155; margin-bottom: 24px;">
                <p style="font-size: 13px; color: #cbd5e1; margin: 0 0 12px 0;">Your one-time verification code is:</p>
                <div style="font-family: 'Courier New', Courier, monospace; font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #34d399; padding: 8px 0;">
                  ${otpCode}
                </div>
                <p style="font-size: 11px; color: #64748b; margin: 12px 0 0 0;">
                  Expires in 15 minutes. Never share this code with anyone.
                </p>
              </div>

              <p style="font-size: 12px; color: #64748b; text-align: center; line-height: 1.5; margin: 0;">
                If you did not request this login code, you can safely ignore this email.
              </p>

              <div style="border-top: 1px solid #1e293b; margin-top: 24px; padding-top: 16px; text-align: center;">
                <p style="font-size: 11px; color: #475569; margin: 0;">
                  &copy; ${new Date().getFullYear()} Landmaka Technologies. Lagos, Nigeria.
                </p>
              </div>
            </div>
          `,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        this.logger.error(
          `[Resend] Failed to send OTP email to ${trimmedTo} (HTTP ${response.status}): ${JSON.stringify(data)}`,
        );
        return {
          success: false,
          error: data?.message || `HTTP ${response.status} from Resend API`,
        };
      }

      this.logger.log(
        `[Resend] OTP email successfully dispatched to ${trimmedTo} (ID: ${data?.id})`,
      );
      return { success: true, id: data?.id };
    } catch (err: any) {
      this.logger.error(
        `[Resend] Network exception sending OTP email to ${trimmedTo}: ${err.message}`,
      );
      return { success: false, error: err.message };
    }
  }

  /**
   * Dispatches a consent invite link email via Resend.
   */
  async sendConsentInviteEmail(
    to: string,
    consentUrl: string,
    merchantName: string,
  ): Promise<SendEmailResult> {
    const trimmedTo = to.trim().toLowerCase();
    if (!this.apiKey) {
      this.logger.warn('[Resend] Skipping consent invite email: RESEND_API_KEY not configured.');
      return { success: false, error: 'RESEND_API_KEY not configured.' };
    }
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.fromAddress,
          to: [trimmedTo],
          subject: `${merchantName} requested your Landmaka Delivery Pass`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; background-color: #020617; color: #f8fafc; border-radius: 16px; border: 1px solid #1e293b;">
              <div style="text-align: center; margin-bottom: 24px;">
                <div style="display: inline-block; width: 44px; height: 44px; line-height: 44px; border-radius: 12px; background-color: #059669; color: #ffffff; font-size: 22px; font-weight: bold;">
                  LM
                </div>
                <h1 style="font-size: 20px; font-weight: 700; color: #ffffff; margin: 12px 0 4px 0;">Landmaka Lite</h1>
                <p style="font-size: 12px; color: #94a3b8; margin: 0;">Seamless Direct Doorstep Deliveries</p>
              </div>

              <div style="background-color: #0f172a; border-radius: 12px; padding: 20px; border: 1px solid #334155; margin-bottom: 24px;">
                <p style="font-size: 14px; color: #e2e8f0; line-height: 1.5; margin: 0 0 16px 0;">
                  <strong>${merchantName}</strong> wants to make sure your package arrives at your exact gate without couriers repeatedly calling you for directions.
                </p>
                <div style="text-align: center; margin: 16px 0;">
                  <a href="${consentUrl}" style="background-color: #059669; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: 600; font-size: 13px; display: inline-block;">
                    Activate Delivery Pass &rarr;
                  </a>
                </div>
                <p style="font-size: 11px; color: #64748b; text-align: center; margin: 12px 0 0 0;">
                  Secure 1-click authorization &bull; Expires in 48 hours
                </p>
              </div>

              <p style="font-size: 11px; color: #64748b; line-height: 1.4; word-break: break-all;">
                Or paste this link in your browser:<br/>
                <a href="${consentUrl}" style="color: #34d399;">${consentUrl}</a>
              </p>
            </div>
          `,
        }),
      });

      const data = await response.json();
      return {
        success: response.ok,
        id: data?.id,
        error: !response.ok ? data?.message : undefined,
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }
}
