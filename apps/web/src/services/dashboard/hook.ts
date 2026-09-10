import {
  useQuery,
  useMutation,
  useQueryClient,
  UseQueryOptions,
  UseMutationOptions,
} from '@tanstack/react-query';
import {
  getLocations,
  getLocation,
  createLocation,
  deleteLocation,
  getDeliveries,
  getDelivery,
  createDelivery,
  recordDeliveryOutcome,
  optimizeRoute,
  getPilotMetrics,
  getZones,
  getApiKeys,
  createApiKey,
  deleteApiKey,
  getWebhookConfig,
  updateWebhook,
  testWebhook,
  getCorrections,
  createCorrection,
  acceptCorrection,
  rejectCorrection,
  getProofDeliveries,
  getProofDelivery,
  createProofDelivery,
} from './index';
import type {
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
  ListParams,
  AcceptCorrectionResult,
  CreateApiKeyResult,
  UpdateWebhookResult,
  DeleteResult,
} from './type';

export const DASHBOARD_KEYS = {
  all: ['dashboard'] as const,
  locations: () => [...DASHBOARD_KEYS.all, 'locations'] as const,
  location: (id: string) => [...DASHBOARD_KEYS.locations(), id] as const,
  deliveries: () => [...DASHBOARD_KEYS.all, 'deliveries'] as const,
  delivery: (id: string) => [...DASHBOARD_KEYS.deliveries(), id] as const,
  metrics: () => [...DASHBOARD_KEYS.all, 'metrics'] as const,
  zones: () => [...DASHBOARD_KEYS.all, 'zones'] as const,
  apiKeys: () => [...DASHBOARD_KEYS.all, 'apiKeys'] as const,
  webhooks: () => [...DASHBOARD_KEYS.all, 'webhooks'] as const,
  corrections: () => [...DASHBOARD_KEYS.all, 'corrections'] as const,
  proofDeliveries: () => [...DASHBOARD_KEYS.all, 'proofDeliveries'] as const,
  proofDelivery: (id: string) => [...DASHBOARD_KEYS.proofDeliveries(), id] as const,
};

/* =========================================================================
   LOCATIONS HOOKS
========================================================================= */

export function useLocations(
  params?: ListParams,
  options?: Omit<UseQueryOptions<LocationItem[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery<LocationItem[], Error>({
    queryKey: [...DASHBOARD_KEYS.locations(), params ?? {}],
    queryFn: () => getLocations({ limit: 100, ...params }),
    ...options,
  });
}

export function useLocation(
  id: string,
  options?: Omit<UseQueryOptions<LocationItem, Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery<LocationItem, Error>({
    queryKey: DASHBOARD_KEYS.location(id),
    queryFn: () => getLocation(id),
    enabled: Boolean(id),
    ...options,
  });
}

export function useCreateLocation(
  options?: UseMutationOptions<LocationItem, Error, Partial<CreateLocationPayload>>
) {
  const queryClient = useQueryClient();

  return useMutation<LocationItem, Error, Partial<CreateLocationPayload>>({
    mutationFn: (payload: Partial<CreateLocationPayload>) => createLocation(payload),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.locations() });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.metrics() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useDeleteLocation(
  options?: UseMutationOptions<DeleteResult, Error, string>
) {
  const queryClient = useQueryClient();

  return useMutation<DeleteResult, Error, string>({
    mutationFn: (id: string) => deleteLocation(id),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.locations() });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.metrics() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

/* =========================================================================
   DELIVERIES & POD HOOKS
========================================================================= */

export function useDeliveries(
  params?: ListParams,
  options?: Omit<UseQueryOptions<DeliveryItem[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery<DeliveryItem[], Error>({
    queryKey: [...DASHBOARD_KEYS.deliveries(), params ?? {}],
    queryFn: () => getDeliveries({ limit: 100, ...params }),
    ...options,
  });
}

export function useDelivery(
  id: string,
  options?: Omit<UseQueryOptions<DeliveryItem, Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery<DeliveryItem, Error>({
    queryKey: DASHBOARD_KEYS.delivery(id),
    queryFn: () => getDelivery(id),
    enabled: Boolean(id),
    ...options,
  });
}

export function useCreateDelivery(
  options?: UseMutationOptions<DeliveryItem, Error, Partial<CreateDeliveryPayload>>
) {
  const queryClient = useQueryClient();

  return useMutation<DeliveryItem, Error, Partial<CreateDeliveryPayload>>({
    mutationFn: (payload: Partial<CreateDeliveryPayload>) => createDelivery(payload),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.deliveries() });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.metrics() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useRecordDeliveryOutcome(
  options?: UseMutationOptions<DeliveryItem, Error, { id: string; payload: RecordOutcomePayload }>
) {
  const queryClient = useQueryClient();

  return useMutation<DeliveryItem, Error, { id: string; payload: RecordOutcomePayload }>({
    mutationFn: ({ id, payload }) => recordDeliveryOutcome(id, payload),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.deliveries() });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.metrics() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

/* =========================================================================
   ROUTING HOOK
========================================================================= */

export function useOptimizeRoute(
  options?: UseMutationOptions<RouteOptimizationResult, Error, OptimizeRoutePayload>
) {
  return useMutation<RouteOptimizationResult, Error, OptimizeRoutePayload>({
    mutationFn: (payload: OptimizeRoutePayload) => optimizeRoute(payload),
    ...options,
  });
}

/* =========================================================================
   METRICS & SCORECARD HOOK
========================================================================= */

export function usePilotMetrics(
  options?: Omit<UseQueryOptions<PilotMetricsData, Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery<PilotMetricsData, Error>({
    queryKey: DASHBOARD_KEYS.metrics(),
    queryFn: getPilotMetrics,
    ...options,
  });
}

/* =========================================================================
   ZONES HOOK
========================================================================= */

export function useZones(
  options?: Omit<UseQueryOptions<ZoneItem[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery<ZoneItem[], Error>({
    queryKey: DASHBOARD_KEYS.zones(),
    queryFn: getZones,
    ...options,
  });
}

/* =========================================================================
   API KEYS HOOKS
========================================================================= */

export function useApiKeys(
  options?: Omit<UseQueryOptions<ApiKeyItem[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery<ApiKeyItem[], Error>({
    queryKey: DASHBOARD_KEYS.apiKeys(),
    queryFn: getApiKeys,
    ...options,
  });
}

export function useCreateApiKey(
  options?: UseMutationOptions<CreateApiKeyResult, Error, CreateApiKeyPayload>
) {
  const queryClient = useQueryClient();

  return useMutation<CreateApiKeyResult, Error, CreateApiKeyPayload>({
    mutationFn: (payload: CreateApiKeyPayload) => createApiKey(payload),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.apiKeys() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useDeleteApiKey(
  options?: UseMutationOptions<DeleteResult, Error, string>
) {
  const queryClient = useQueryClient();

  return useMutation<DeleteResult, Error, string>({
    mutationFn: (id: string) => deleteApiKey(id),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.apiKeys() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

/* =========================================================================
   WEBHOOKS HOOKS
========================================================================= */

export function useWebhookConfig(
  options?: Omit<UseQueryOptions<WebhookConfig, Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery<WebhookConfig, Error>({
    queryKey: DASHBOARD_KEYS.webhooks(),
    queryFn: getWebhookConfig,
    ...options,
  });
}

export function useUpdateWebhook(
  options?: UseMutationOptions<UpdateWebhookResult, Error, UpdateWebhookPayload>
) {
  const queryClient = useQueryClient();

  return useMutation<UpdateWebhookResult, Error, UpdateWebhookPayload>({
    mutationFn: (payload: UpdateWebhookPayload) => updateWebhook(payload),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.webhooks() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

/* =========================================================================
   CORRECTIONS HOOKS
========================================================================= */

export function useCorrections(
  params?: ListParams,
  options?: Omit<UseQueryOptions<CorrectionItem[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery<CorrectionItem[], Error>({
    queryKey: [...DASHBOARD_KEYS.corrections(), params ?? {}],
    queryFn: () => getCorrections({ limit: 100, ...params }),
    ...options,
  });
}

export function useCreateCorrection(
  options?: UseMutationOptions<AcceptCorrectionResult, Error, CreateCorrectionPayload>
) {
  const queryClient = useQueryClient();

  return useMutation<AcceptCorrectionResult, Error, CreateCorrectionPayload>({
    mutationFn: (payload: CreateCorrectionPayload) => createCorrection(payload),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.corrections() });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.locations() });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.metrics() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useAcceptCorrection(options?: UseMutationOptions<AcceptCorrectionResult, Error, string>) {
  const queryClient = useQueryClient();

  return useMutation<AcceptCorrectionResult, Error, string>({
    mutationFn: (id: string) => acceptCorrection(id),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.corrections() });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.locations() });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.metrics() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useRejectCorrection(options?: UseMutationOptions<AcceptCorrectionResult, Error, string>) {
  const queryClient = useQueryClient();

  return useMutation<AcceptCorrectionResult, Error, string>({
    mutationFn: (id: string) => rejectCorrection(id),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.corrections() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useTestWebhook(options?: UseMutationOptions<WebhookTestResult, Error, TestWebhookPayload>) {
  const queryClient = useQueryClient();

  return useMutation<WebhookTestResult, Error, TestWebhookPayload>({
    mutationFn: (payload: TestWebhookPayload) => testWebhook(payload),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.webhooks() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

/* =========================================================================
   PROOF OF DELIVERY HOOKS
========================================================================= */

export function useProofDeliveries(
  params?: QueryProofOfDeliveryParams,
  options?: Omit<UseQueryOptions<ProofOfDeliveryItem[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery<ProofOfDeliveryItem[], Error>({
    queryKey: [...DASHBOARD_KEYS.proofDeliveries(), params ?? {}],
    queryFn: () => getProofDeliveries({ limit: 100, ...params }),
    ...options,
  });
}

export function useProofDelivery(
  id: string,
  options?: Omit<UseQueryOptions<ProofOfDeliveryItem, Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery<ProofOfDeliveryItem, Error>({
    queryKey: DASHBOARD_KEYS.proofDelivery(id),
    queryFn: () => getProofDelivery(id),
    enabled: Boolean(id),
    ...options,
  });
}

export function useCreateProofDelivery(
  options?: UseMutationOptions<CreateProofOfDeliveryResult, Error, Partial<CreateProofOfDeliveryPayload>>
) {
  const queryClient = useQueryClient();

  return useMutation<CreateProofOfDeliveryResult, Error, Partial<CreateProofOfDeliveryPayload>>({
    mutationFn: (payload: Partial<CreateProofOfDeliveryPayload>) => createProofDelivery(payload),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.proofDeliveries() });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.deliveries() });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.metrics() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}
