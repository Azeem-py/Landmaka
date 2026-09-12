export interface LocationItem {
  id: string;
  merchantId: string;
  latitude: number;
  longitude: number;
  landmarkText: string;
  gateDescription?: string | null;
  unitPath?: string | null;
  photoUrl?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  confidenceScore: number;
  status: 'UNVERIFIED' | 'TRUSTED' | 'FLAGGED';
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLocationPayload {
  landmarkText: string;
  latitude: number;
  longitude: number;
  gateDescription?: string;
  unitPath?: string;
  photoUrl?: string;
  contactName?: string;
  contactPhone?: string;
}

export interface DeliveryLocationRef {
  id: string;
  latitude: number;
  longitude: number;
  landmarkText: string;
  confidenceScore: number;
  status: 'UNVERIFIED' | 'TRUSTED' | 'FLAGGED';
}

export interface DeliveryItem {
  id: string;
  merchantId: string;
  trackingReference: string;
  recipientName?: string | null;
  recipientPhone?: string | null;
  status: 'PENDING' | 'DISPATCHED' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED' | 'RESCHEDULED';
  isBaseline: boolean;
  callAttempts: number;
  failureReason?: string | null;
  transitDurationMinutes?: number | null;
  notes?: string | null;
  createdAt: string;
  locationId?: string | null;
  location?: DeliveryLocationRef | null;
}

export interface CreateDeliveryPayload {
  trackingReference: string;
  recipientName?: string;
  recipientPhone?: string;
  locationId?: string;
  isBaseline?: boolean;
  notes?: string;
}

export interface RecordOutcomePayload {
  status: 'DELIVERED' | 'FAILED' | 'RESCHEDULED';
  callAttempts: number;
  transitDurationMinutes?: number;
  failureReason?: string;
  notes?: string;
}

export interface PilotCohortMetrics {
  totalDeliveries: number;
  deliveredCount: number;
  failedCount: number;
  rescheduledCount: number;
  failedDeliveryRatePct: number;
  totalCallAttempts: number;
  avgCallAttemptsPerDelivery: number;
  avgTransitDurationMinutes: number;
}

export interface PilotMetricsData {
  merchantId: string;
  merchantName: string;
  baseline: PilotCohortMetrics;
  pilot: PilotCohortMetrics;
  improvements: {
    failedDeliveryRateReductionPct: number;
    callAttemptsReductionPct: number;
    avgMinutesSavedPerDelivery: number;
  };
  locationMaturity: {
    totalLocations: number;
    trustedLocations: number;
    unverifiedLocations: number;
    trustedRatePct: number;
  };
  failureReasonsDistribution?: {
    baseline: Record<string, number>;
    pilot: Record<string, number>;
  };
}

export interface ZoneItem {
  id: string;
  merchantId: string;
  name: string;
  boundaryGeoJson: string;
  isActive: boolean;
  createdAt: string;
}

export interface RouteStopInput {
  id: string;
  latitude: number;
  longitude: number;
  label?: string;
  notes?: string;
}

export interface OptimizeRoutePayload {
  origin: {
    latitude: number;
    longitude: number;
    label?: string;
  };
  stops: RouteStopInput[];
  roundTrip?: boolean;
}

export interface RouteLeg {
  fromStopId: string;
  toStopId: string;
  distanceMeters: number;
  durationSeconds: number;
}

export interface RouteOptimizationResult {
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  orderedStops: Array<{
    sequenceIndex: number;
    id: string;
    latitude: number;
    longitude: number;
    label: string;
    notes?: string;
    distanceFromPreviousMeters: number;
    durationFromPreviousSeconds: number;
  }>;
  legs: RouteLeg[];
  geometryGeoJson?: any;
}

export interface ApiKeyItem {
  id: string;
  merchantId?: string;
  name: string;
  key: string;
  rawKey?: string;
  maskedKey?: string;
  type: 'SECRET' | 'PUBLIC';
  rateLimitPerMin: number;
  isActive: boolean;
  createdAt: string;
}

export interface CreateApiKeyPayload {
  name: string;
  type?: 'SECRET' | 'PUBLIC';
  rateLimitPerMin?: number;
}

export interface WebhookLogItem {
  id: string;
  event: string;
  endpoint: string;
  statusCode: number;
  timeAgo: string;
  createdAt?: string;
}

export interface WebhookConfig {
  webhookUrl: string | null;
  subscribedEvents?: string[];
  logs?: WebhookLogItem[];
}

export interface UpdateWebhookPayload {
  webhookUrl: string;
}

export interface CorrectionItem {
  id: string;
  merchantId?: string;
  deliveryRef: string;
  locationId?: string | null;
  landmarkText: string;
  originalGate?: string | null;
  reportedGate: string;
  pinDriftMeters: number;
  riderName: string;
  riderConfidence: number;
  type: 'GATE_CONFLICT' | 'PIN_DRIFT_ALERT' | 'CONFIRMATION';
  status: 'PENDING_REVIEW' | 'ACCEPTED' | 'REJECTED';
  createdAt: string;
}

export interface CreateCorrectionPayload {
  deliveryRef: string;
  landmarkText: string;
  reportedGate: string;
  riderName: string;
  locationId?: string;
  originalGate?: string;
  pinDriftMeters?: number;
  riderConfidence?: number;
  type?: 'GATE_CONFLICT' | 'PIN_DRIFT_ALERT' | 'CONFIRMATION';
}

export interface ProofOfDeliveryItem {
  id: string;
  merchantId: string;
  deliveryId?: string | null;
  trackingReference: string;
  recipientName: string;
  landmarkText: string;
  gateDescription?: string | null;
  latitude: number;
  longitude: number;
  geotag?: string | null;
  podPhotoUrl?: string | null;
  riderName?: string | null;
  riderVehicle?: string | null;
  callAttempts: number;
  otpCode?: string | null;
  otpVerified: boolean;
  verificationHash?: string | null;
  statusCategory: string;
  createdAt: string;
}

export interface CreateProofOfDeliveryResult {
  success: boolean;
  message: string;
  proof: ProofOfDeliveryItem;
  certificate: {
    verificationHash: string;
    trackingReference: string;
    timestamp: string;
    statusCategory: string;
    otpVerified: boolean;
  };
}

export interface CreateProofOfDeliveryPayload {
  trackingReference: string;
  recipientName: string;
  landmarkText: string;
  latitude: number;
  longitude: number;
  gateDescription?: string;
  geotag?: string;
  podPhotoUrl?: string;
  riderName?: string;
  riderVehicle?: string;
  callAttempts?: number;
  otpCode?: string;
}

export interface QueryProofOfDeliveryParams {
  limit?: number;
  offset?: number;
  filterType?: string;
  search?: string;
}

export interface TestWebhookPayload {
  event?: string;
  endpoint?: string;
}

export interface WebhookTestResult {
  success: boolean;
  message: string;
  log: WebhookLogItem & { payload?: string };
}

/** Paginated list envelope returned by backend findAll endpoints. */
export interface PagedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface ListParams {
  limit?: number;
  offset?: number;
  search?: string;
  status?: string;
}

export interface AcceptCorrectionResult {
  success: boolean;
  message: string;
  correction: CorrectionItem;
}

export interface CreateApiKeyResult {
  success: boolean;
  message: string;
  key: ApiKeyItem;
}

export interface UpdateWebhookResult {
  success: boolean;
  message: string;
  webhookUrl: string;
  subscribedEvents: string[];
}

export interface DeleteResult {
  success: boolean;
  id?: string;
}
