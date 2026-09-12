import api from '../api';
import type {
  AdminBusiness,
  AdminDispatchHub,
  AdminEdgeGateway,
  AdminOverviewData,
  AdminPricingConfig,
  AdminApiKeyRecord,
  AdminCorrectionItem,
  AdminInvoiceRecord,
  AdminAuditLog,
  AdminLockdownStatus,
} from './type';

export * from './type';

/**
 * Admin API service layer connected directly to NestJS backend (/api/v1/admin/*)
 */
export async function getAdminOverview(): Promise<AdminOverviewData> {
  const { data } = await api.get<AdminOverviewData>('/api/v1/admin/overview');
  return data;
}

export async function getAdminBusinesses(params?: {
  search?: string;
  tier?: string;
  status?: string;
}): Promise<AdminBusiness[]> {
  const { data } = await api.get<AdminBusiness[]>('/api/v1/admin/businesses', { params });
  return data;
}

export async function createAdminBusiness(payload: {
  name: string;
  category?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  tier?: string;
  corridor?: string;
  initialBalanceNgn?: number;
}): Promise<any> {
  const { data } = await api.post('/api/v1/admin/businesses', payload);
  return data;
}

export async function updateBusinessStatus(
  id: string,
  status: 'ACTIVE' | 'SUSPENDED',
  reason?: string
): Promise<any> {
  const { data } = await api.patch(`/api/v1/admin/businesses/${id}/status`, { status, reason });
  return data;
}

export async function topupBusinessWallet(id: string, amountNgn: number): Promise<any> {
  const { data } = await api.post(`/api/v1/admin/businesses/${id}/wallet/topup`, { amountNgn });
  return data;
}

export async function getAdminHubs(): Promise<AdminDispatchHub[]> {
  const { data } = await api.get<AdminDispatchHub[]>('/api/v1/admin/hubs');
  return data;
}

export async function createAdminHub(payload: {
  name: string;
  code: string;
  corridor: string;
  latitude: number;
  longitude: number;
  address?: string;
  status?: string;
  confidenceScore?: number;
}): Promise<AdminDispatchHub> {
  const { data } = await api.post<AdminDispatchHub>('/api/v1/admin/hubs', payload);
  return data;
}

export async function updateAdminHub(
  id: string,
  payload: Partial<AdminDispatchHub>
): Promise<AdminDispatchHub> {
  const { data } = await api.patch<AdminDispatchHub>(`/api/v1/admin/hubs/${id}`, payload);
  return data;
}

export async function deleteAdminHub(id: string): Promise<any> {
  const { data } = await api.delete(`/api/v1/admin/hubs/${id}`);
  return data;
}

export async function getAdminGateways(): Promise<AdminEdgeGateway[]> {
  const { data } = await api.get<AdminEdgeGateway[]>('/api/v1/admin/system/gateways');
  return data;
}

export async function createAdminGateway(payload: {
  name: string;
  region: string;
  endpoint?: string;
  status?: string;
}): Promise<AdminEdgeGateway> {
  const { data } = await api.post<AdminEdgeGateway>('/api/v1/admin/system/gateways', payload);
  return data;
}

export async function updateAdminGateway(
  id: string,
  payload: Partial<AdminEdgeGateway>
): Promise<AdminEdgeGateway> {
  const { data } = await api.patch<AdminEdgeGateway>(`/api/v1/admin/system/gateways/${id}`, payload);
  return data;
}

export async function updateBusinessRates(
  id: string,
  rates: {
    customCaptureRateNgn?: number;
    customRoutingRateNgn?: number;
    customPodRateNgn?: number;
  }
): Promise<any> {
  const { data } = await api.patch(`/api/v1/admin/businesses/${id}/rates`, rates);
  return data;
}

export async function getAdminApiKeys(params?: {
  search?: string;
  status?: string;
  environment?: string;
}): Promise<AdminApiKeyRecord[]> {
  const { data } = await api.get<AdminApiKeyRecord[]>('/api/v1/admin/api-keys', { params });
  return data;
}

export async function createAdminApiKey(payload: {
  businessId: string;
  label: string;
  environment?: 'production' | 'staging' | 'sandbox';
  rateLimitPerMin?: number;
}): Promise<any> {
  const { data } = await api.post('/api/v1/admin/api-keys', payload);
  return data;
}

export async function rotateAdminApiKey(id: string): Promise<any> {
  const { data } = await api.post(`/api/v1/admin/api-keys/${id}/rotate`);
  return data;
}

export async function updateAdminApiKeyRateLimit(
  id: string,
  rateLimitPerMin: number
): Promise<any> {
  const { data } = await api.patch(`/api/v1/admin/api-keys/${id}/rate-limit`, { rateLimitPerMin });
  return data;
}

export async function updateAdminApiKeyStatus(
  id: string,
  status: 'ACTIVE' | 'REVOKED'
): Promise<any> {
  const { data } = await api.patch(`/api/v1/admin/api-keys/${id}/status`, { status });
  return data;
}

export async function getAdminCorrections(params?: {
  status?: string;
}): Promise<AdminCorrectionItem[]> {
  const { data } = await api.get<AdminCorrectionItem[]>('/api/v1/admin/corrections', { params });
  return data;
}

export async function approveAdminCorrection(id: string): Promise<any> {
  const { data } = await api.patch(`/api/v1/admin/corrections/${id}/approve`);
  return data;
}

export async function rejectAdminCorrection(id: string): Promise<any> {
  const { data } = await api.patch(`/api/v1/admin/corrections/${id}/reject`);
  return data;
}

export async function getAdminPricing(): Promise<AdminPricingConfig> {
  const { data } = await api.get<AdminPricingConfig>('/api/v1/admin/pricing');
  return data;
}

export async function updateAdminPricing(payload: Partial<AdminPricingConfig>): Promise<AdminPricingConfig> {
  const { data } = await api.put<AdminPricingConfig>('/api/v1/admin/pricing', payload);
  return data;
}

export async function getAdminInvoices(params?: {
  status?: string;
}): Promise<AdminInvoiceRecord[]> {
  const { data } = await api.get<AdminInvoiceRecord[]>('/api/v1/admin/invoices', { params });
  return data;
}

export async function createAdminInvoice(payload: {
  businessId: string;
  amountNgn: number;
  period: string;
  paymentGateway?: string;
  itemBreakdown?: {
    locationCaptures: number;
    routeStops: number;
    podVerifications: number;
  };
}): Promise<AdminInvoiceRecord> {
  const { data } = await api.post<AdminInvoiceRecord>('/api/v1/admin/invoices', payload);
  return data;
}

export async function updateAdminInvoiceStatus(
  id: string,
  status: 'PAID' | 'PENDING' | 'OVERDUE'
): Promise<any> {
  const { data } = await api.patch(`/api/v1/admin/invoices/${id}/status`, { status });
  return data;
}

export async function getSystemTelemetry(): Promise<any> {
  const { data } = await api.get('/api/v1/admin/system/telemetry');
  return data;
}

export async function getAdminAuditLogs(params?: {
  search?: string;
  level?: string;
}): Promise<AdminAuditLog[]> {
  const { data } = await api.get<AdminAuditLog[]>('/api/v1/admin/system/audit-logs', { params });
  return data;
}

export async function createAdminAuditLog(payload: {
  action: string;
  targetEntity: string;
  details: string;
  level?: 'INFO' | 'WARN' | 'CRITICAL';
}): Promise<any> {
  const { data } = await api.post('/api/v1/admin/system/audit-logs', payload);
  return data;
}

export async function getPlatformLockdown(): Promise<AdminLockdownStatus> {
  const { data } = await api.get<AdminLockdownStatus>('/api/v1/admin/system/lockdown');
  return data;
}

export async function setPlatformLockdown(active: boolean, reason?: string): Promise<AdminLockdownStatus> {
  const { data } = await api.post<AdminLockdownStatus>('/api/v1/admin/system/lockdown', { active, reason });
  return data;
}

