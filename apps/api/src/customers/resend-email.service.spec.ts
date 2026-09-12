import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ResendEmailService } from './resend-email.service.js';

describe('ResendEmailService', () => {
  let service: ResendEmailService;

  beforeEach(() => {
    service = new ResendEmailService();
  });

  it('should send OTP verification email successfully', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({ id: 'msg_resend_999' }),
      }),
    );

    const result = await service.sendOtpEmail('chioma@example.com', '482910');

    expect(result.success).toBe(true);
    expect(result.id).toBe('msg_resend_999');
    expect(fetch).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: expect.stringContaining('re_'),
        }),
        body: expect.stringContaining('482910'),
      }),
    );

    vi.unstubAllGlobals();
  });

  it('should handle Resend API error gracefully without throwing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: vi.fn().mockResolvedValue({ message: 'Domain verification required' }),
      }),
    );

    const result = await service.sendOtpEmail('invalid@domain.test', '123456');

    expect(result.success).toBe(false);
    expect(result.error).toContain('Domain verification required');

    vi.unstubAllGlobals();
  });
});
