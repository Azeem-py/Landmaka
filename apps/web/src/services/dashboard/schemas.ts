import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { FieldValues, Resolver } from 'react-hook-form';

/**
 * zod v4 infers coerced inputs (z.coerce.number(), .default()) as `unknown`,
 * which mismatches react-hook-form's Resolver<T> input side. This helper
 * re-types the resolver to the schema's output so forms stay fully typed
 * while runtime validation is unchanged.
 */
export function zodResolverFor<T extends FieldValues>(schema: { _output: T }): Resolver<T> {
  return zodResolver(schema as never) as unknown as Resolver<T>;
}

export const NIGERIA_PHONE_REGEX = /^\+?[0-9\s-]{7,20}$/;

export const locationFormSchema = z.object({
  landmarkText: z.string().trim().min(3, 'Landmark is required (min 3 characters).').max(255),
  latitude: z.coerce.number().min(-90).max(90, 'Latitude must be between -90 and 90.'),
  longitude: z.coerce.number().min(-180).max(180, 'Longitude must be between -180 and 180.'),
  gateDescription: z.string().trim().max(500).optional().or(z.literal('')),
  unitPath: z.string().trim().max(255).optional().or(z.literal('')),
  contactName: z.string().trim().max(120).optional().or(z.literal('')),
  contactPhone: z
    .string()
    .trim()
    .max(20)
    .regex(NIGERIA_PHONE_REGEX, 'Enter a valid phone number.')
    .optional()
    .or(z.literal('')),
  photoUrl: z
    .string()
    .trim()
    .max(2048)
    .refine((v) => v === '' || v === undefined || /^(https?:\/\/|\/uploads\/).+/.test(v), 'Photo must be a valid http(s) or hosted /uploads/ URL.')
    .optional()
    .or(z.literal('')),
});

export type LocationFormValues = z.infer<typeof locationFormSchema>;

export const deliveryFormSchema = z.object({
  trackingReference: z.string().trim().min(3, 'Tracking reference is required.').max(64),
  recipientName: z.string().trim().max(120).optional().or(z.literal('')),
  recipientPhone: z
    .string()
    .trim()
    .max(20)
    .regex(NIGERIA_PHONE_REGEX, 'Enter a valid phone number.')
    .optional()
    .or(z.literal('')),
  locationId: z.string().trim().max(64).optional().or(z.literal('')),
  isBaseline: z.boolean().optional().default(false),
});

export type DeliveryFormValues = z.infer<typeof deliveryFormSchema>;

export const DELIVERY_FAILURE_REASONS = [
  'COULD_NOT_LOCATE_ADDRESS',
  'CUSTOMER_UNREACHABLE',
  'CUSTOMER_UNAVAILABLE',
  'RESTRICTED_ACCESS_GATE',
  'OTHER',
] as const;

export const deliveryOutcomeSchema = z
  .object({
    status: z.enum(['DELIVERED', 'FAILED', 'RESCHEDULED'], { message: 'Select an outcome.' }),
    callAttempts: z.coerce.number().int().min(0).max(50),
    transitDurationMinutes: z.coerce.number().int().min(0).max(1440).optional(),
    failureReason: z.enum(DELIVERY_FAILURE_REASONS).optional().or(z.literal('')),
    notes: z.string().trim().max(500).optional().or(z.literal('')),
  })
  .superRefine((val, ctx) => {
    if (val.status === 'FAILED' && !val.failureReason) {
      ctx.addIssue({ code: 'custom', path: ['failureReason'], message: 'Failure reason is required for failed deliveries.' });
    }
    if (val.status === 'DELIVERED' && val.failureReason) {
      ctx.addIssue({ code: 'custom', path: ['failureReason'], message: 'Failure reason must be empty for delivered outcomes.' });
    }
  });

export type DeliveryOutcomeValues = z.infer<typeof deliveryOutcomeSchema>;

export const correctionFormSchema = z.object({
  deliveryRef: z.string().trim().min(3, 'Delivery reference is required.').max(64),
  landmarkText: z.string().trim().min(3, 'Landmark is required.').max(255),
  reportedGate: z.string().trim().min(3, 'Reported gate description is required.').max(500),
  riderName: z.string().trim().min(2, 'Rider name is required.').max(120),
  pinDriftMeters: z.coerce.number().int().min(0).max(100000).optional().default(0),
  riderConfidence: z.coerce.number().int().min(0).max(100).optional().default(80),
});

export type CorrectionFormValues = z.infer<typeof correctionFormSchema>;

export const proofOfDeliveryFormSchema = z.object({
  trackingReference: z.string().trim().min(3, 'Tracking reference is required.').max(64),
  recipientName: z.string().trim().min(2, 'Recipient name is required.').max(120),
  landmarkText: z.string().trim().min(3, 'Landmark is required.').max(255),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  gateDescription: z.string().trim().max(500).optional().or(z.literal('')),
  geotag: z.string().trim().max(120).optional().or(z.literal('')),
  podPhotoUrl: z
    .string()
    .trim()
    .max(2048)
    .refine((v) => !v || /^https?:\/\/.+/.test(v), 'Photo must be a valid http(s) URL.')
    .optional()
    .or(z.literal('')),
  riderName: z.string().trim().max(120).optional().or(z.literal('')),
  riderVehicle: z.string().trim().max(120).optional().or(z.literal('')),
  callAttempts: z.coerce.number().int().min(0).max(50).optional().default(0),
  otpCode: z
    .string()
    .trim()
    .max(8)
    .refine((v) => !v || /^\d{4,8}$/.test(v), 'OTP must be 4–8 digits.')
    .optional()
    .or(z.literal('')),
});

export type ProofOfDeliveryFormValues = z.infer<typeof proofOfDeliveryFormSchema>;

export const webhookFormSchema = z.object({
  webhookUrl: z
    .string()
    .trim()
    .min(1, 'Webhook URL is required.')
    .max(2048)
    .url('Enter a valid URL.')
    .refine((v) => v.startsWith('https://'), 'Webhook URL must use https://.'),
});

export type WebhookFormValues = z.infer<typeof webhookFormSchema>;

export const apiKeyFormSchema = z.object({
  name: z.string().trim().min(3, 'Key name is required (min 3 characters).').max(80),
  type: z.enum(['SECRET', 'PUBLIC']).optional().default('SECRET'),
  rateLimitPerMin: z.coerce.number().int().min(10).max(10000).optional().default(1000),
});

export type ApiKeyFormValues = z.infer<typeof apiKeyFormSchema>;

/**
 * Device pickers (file/camera) produce `data:` URLs which the API cannot
 * store — only hosted https URLs are accepted. Use this to omit local-only
 * photos from payloads instead of 400ing.
 */
export function splitPhotoValue(raw: string): { hosted?: string; isLocalOnly: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { isLocalOnly: false };
  if (/^(https?:\/\/|\/uploads\/).+/.test(trimmed)) return { hosted: trimmed, isLocalOnly: false };
  return { isLocalOnly: true };
}

export const routeOptimizeFormSchema = z.object({
  originLatitude: z.coerce.number().min(-90).max(90),
  originLongitude: z.coerce.number().min(-180).max(180),
  originLabel: z.string().trim().max(120).optional().or(z.literal('')),
  roundTrip: z.boolean().optional().default(false),
});

export type RouteOptimizeFormValues = z.infer<typeof routeOptimizeFormSchema>;
