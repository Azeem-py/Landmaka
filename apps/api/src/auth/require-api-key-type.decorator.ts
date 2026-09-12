import { SetMetadata } from '@nestjs/common';

export const API_KEY_TYPE_KEY = 'apiKeyType';
export type ApiKeyTypeRequirement = 'SECRET' | 'PUBLIC';

/**
 * Requires a specific API key type (e.g. 'SECRET') when authenticating with an API key.
 * If authentication was performed via user session (JWT), this requirement is satisfied.
 */
export const RequireApiKeyType = (type: ApiKeyTypeRequirement = 'SECRET') =>
  SetMetadata(API_KEY_TYPE_KEY, type);
