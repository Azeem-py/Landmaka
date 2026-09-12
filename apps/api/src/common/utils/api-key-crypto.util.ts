import crypto from 'node:crypto';

export interface GeneratedApiKey {
  rawKey: string;
  keyHash: string;
  keyPrefix: string;
  last4: string;
  maskedKey: string;
}

/**
 * Generates a high-entropy API key (sk_live_ or pk_live_),
 * its cryptographic SHA-256 hash, and UI masking metadata.
 */
export function generateApiKey(type: 'SECRET' | 'PUBLIC' = 'SECRET'): GeneratedApiKey {
  const prefix = type === 'PUBLIC' ? 'pk_live_' : 'sk_live_';
  const randomEntropy = crypto.randomBytes(24).toString('hex');
  const rawKey = `${prefix}${randomEntropy}`;
  const keyHash = hashApiKey(rawKey);
  const last4 = rawKey.slice(-4);
  const maskedKey = `${prefix}••••••••••••${last4}`;

  return {
    rawKey,
    keyHash,
    keyPrefix: prefix,
    last4,
    maskedKey,
  };
}

/**
 * Computes deterministic SHA-256 hash for O(1) indexed database lookups.
 */
export function hashApiKey(rawKey: string): string {
  if (!rawKey || typeof rawKey !== 'string') {
    return '';
  }
  return crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
}

/**
 * Formats a key prefix and last4 suffix into a secure masked string.
 */
export function formatMaskedKey(prefix: string, last4: string): string {
  return `${prefix}••••••••••••${last4}`;
}
