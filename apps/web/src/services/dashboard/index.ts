import api from '../api';
import {
  LocationItem,
  CreateLocationPayload,
  DeliveryItem,
  CreateDeliveryPayload,
  RecordOutcomePayload,
  PilotMetricsData,
  ZoneItem,
  OptimizeRoutePayload,
  RouteOptimizationResult,
  ApiKeyItem,
  CreateApiKeyPayload,
  WebhookConfig,
  UpdateWebhookPayload,
  CorrectionItem,
  CreateCorrectionPayload,
  ProofOfDeliveryItem,
  CreateProofOfDeliveryPayload,
  CreateProofOfDeliveryResult,
  QueryProofOfDeliveryParams,
  TestWebhookPayload,
  WebhookTestResult,
  PagedResult,
  ListParams,
  AcceptCorrectionResult,
  CreateApiKeyResult,
  UpdateWebhookResult,
  DeleteResult,
} from './type';

export * from './type';

/* =========================================================================
   LOCATIONS
========================================================================= */

export async function getLocations(params?: ListParams): Promise<LocationItem[]> {
  const { data } = await api.get<PagedResult<LocationItem> | LocationItem[]>('/api/v1/locations', { params });
  return Array.isArray(data) ? data : (data.items ?? []);
}

export async function getLocation(id: string): Promise<LocationItem> {
  const { data } = await api.get<LocationItem>(`/api/v1/locations/${id}`);
  return data;
}

export async function createLocation(payload: Partial<CreateLocationPayload>): Promise<LocationItem> {
  const { data } = await api.post<LocationItem>('/api/v1/locations', payload);
  return data;
}

export async function deleteLocation(id: string): Promise<DeleteResult> {
  const { data } = await api.delete<DeleteResult>(`/api/v1/locations/${id}`);
  return data;
}

/* =========================================================================
   DELIVERIES & OUTCOMES
========================================================================= */

export async function getDeliveries(params?: ListParams): Promise<DeliveryItem[]> {
  const { data } = await api.get<PagedResult<DeliveryItem> | DeliveryItem[]>('/api/v1/deliveries', { params });
  return Array.isArray(data) ? data : (data.items ?? []);
}

export async function getDelivery(id: string): Promise<DeliveryItem> {
  const { data } = await api.get<DeliveryItem>(`/api/v1/deliveries/${id}`);
  return data;
}

export async function createDelivery(payload: Partial<CreateDeliveryPayload>): Promise<DeliveryItem> {
  const { data } = await api.post<DeliveryItem>('/api/v1/deliveries', payload);
  return data;
}

export async function recordDeliveryOutcome(
  id: string,
  payload: RecordOutcomePayload
): Promise<DeliveryItem> {
  const { data } = await api.patch<DeliveryItem>(`/api/v1/deliveries/${id}/outcome`, payload);
  return data;
}

/* =========================================================================
   ROUTE OPTIMIZATION (OSRM)
========================================================================= */

export async function optimizeRoute(payload: OptimizeRoutePayload): Promise<RouteOptimizationResult> {
  const { data } = await api.post<RouteOptimizationResult>('/api/v1/routes/optimize', payload);
  return data;
}

/* =========================================================================
   METRICS & SCORECARD
========================================================================= */

export async function getPilotMetrics(): Promise<PilotMetricsData> {
  const { data } = await api.get<PilotMetricsData>('/api/v1/metrics/pilot');
  return data;
}

/* =========================================================================
   ZONES
========================================================================= */

export async function getZones(): Promise<ZoneItem[]> {
  const { data } = await api.get<ZoneItem[]>('/api/v1/zones');
  return data;
}

/* =========================================================================
   API KEYS & AUTH TOKENS
========================================================================= */

export async function getApiKeys(): Promise<ApiKeyItem[]> {
  const { data } = await api.get<{ items: ApiKeyItem[]; total: number } | ApiKeyItem[]>('/api/v1/api-keys');
  return Array.isArray(data) ? data : (data.items ?? []);
}

export async function createApiKey(payload: CreateApiKeyPayload): Promise<CreateApiKeyResult> {
  const { data } = await api.post<CreateApiKeyResult>('/api/v1/api-keys', payload);
  return data;
}

export async function deleteApiKey(id: string): Promise<DeleteResult> {
  const { data } = await api.delete<DeleteResult>(`/api/v1/api-keys/${id}`);
  return data;
}

/* =========================================================================
   WEBHOOKS & EVENT STREAMS
========================================================================= */

export async function getWebhookConfig(): Promise<WebhookConfig> {
  const { data } = await api.get<WebhookConfig>('/api/v1/webhooks');
  return data;
}

export async function updateWebhook(payload: UpdateWebhookPayload): Promise<UpdateWebhookResult> {
  const { data } = await api.patch<UpdateWebhookResult>('/api/v1/webhooks', payload);
  return data;
}

/* =========================================================================
   CORRECTIONS & AUDIT QUEUE
========================================================================= */

export async function getCorrections(params?: ListParams): Promise<CorrectionItem[]> {
  const { data } = await api.get<PagedResult<CorrectionItem> | CorrectionItem[]>('/api/v1/corrections', { params });
  return Array.isArray(data) ? data : (data.items ?? []);
}

export async function createCorrection(payload: CreateCorrectionPayload): Promise<AcceptCorrectionResult> {
  const { data } = await api.post<AcceptCorrectionResult>('/api/v1/corrections', payload);
  return data;
}

export async function acceptCorrection(id: string): Promise<AcceptCorrectionResult> {
  const { data } = await api.patch<AcceptCorrectionResult>(`/api/v1/corrections/${id}/accept`);
  return data;
}

export async function rejectCorrection(id: string): Promise<AcceptCorrectionResult> {
  const { data } = await api.patch<AcceptCorrectionResult>(`/api/v1/corrections/${id}/reject`);
  return data;
}

/* =========================================================================
   PROOF OF DELIVERY
========================================================================= */

export async function getProofDeliveries(params?: QueryProofOfDeliveryParams): Promise<ProofOfDeliveryItem[]> {
  const { data } = await api.get<PagedResult<ProofOfDeliveryItem> | ProofOfDeliveryItem[]>('/api/v1/proof-of-delivery', { params });
  return Array.isArray(data) ? data : (data.items ?? []);
}

export async function getProofDelivery(id: string): Promise<ProofOfDeliveryItem> {
  const { data } = await api.get<ProofOfDeliveryItem>(`/api/v1/proof-of-delivery/${id}`);
  return data;
}

export async function createProofDelivery(payload: Partial<CreateProofOfDeliveryPayload>): Promise<CreateProofOfDeliveryResult> {
  const { data } = await api.post<CreateProofOfDeliveryResult>('/api/v1/proof-of-delivery', payload);
  return data;
}

export async function testWebhook(payload: TestWebhookPayload): Promise<WebhookTestResult> {
  const { data } = await api.post<WebhookTestResult>('/api/v1/webhooks/test', payload);
  return data;
}

/* =========================================================================
   MEDIA UPLOADS
========================================================================= */

export async function uploadMedia(payload: { data: string; filename?: string }): Promise<{ url: string; filename: string; size: number }> {
  const { data } = await api.post<{ url: string; filename: string; size: number }>('/api/v1/uploads', payload);
  return data;
}

