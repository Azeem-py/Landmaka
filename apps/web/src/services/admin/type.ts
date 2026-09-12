export interface AdminBusiness {
  id: string;
  name: string;
  slug: string;
  category: string;
  contactPerson: string;
  email: string;
  phone: string | null;
  tier: string;
  status: string;
  suspensionReason?: string | null;
  walletBalanceNgn: number;
  totalSpendNgn: number;
  activeDeliveriesToday: number;
  deliveriesCount: number;
  totalLocationsCaptured: number;
  locationsCount: number;
  apiKeyCount: number;
  rateLimitPerMin: number;
  customRates?: {
    customCaptureRateNgn?: number;
    customRoutingRateNgn?: number;
    customPodRateNgn?: number;
  } | null;
  customCaptureRateNgn?: number;
  customRoutingRateNgn?: number;
  customPodRateNgn?: number;
  corridor?: string | null;
  techStack?: string | null;
  joinedDate: string;
  lastActive: string;
}

export interface AdminDispatchHub {
  id: string;
  name: string;
  code: string;
  corridor: string;
  latitude: number;
  longitude: number;
  address?: string | null;
  status: string;
  confidenceScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminEdgeGateway {
  id: string;
  name: string;
  region: string;
  endpoint: string;
  status: string;
}

export interface AdminOverviewData {
  metrics: {
    totalBusinesses: number;
    activeBusinesses: number;
    suspendedBusinesses: number;
    totalLocationsCaptured: number;
    activeDeliveriesToday: number;
    totalDeliveriesAllTime: number;
    openCorrectionsCount: number;
    totalRevenueNgn: number;
    trustedRatePct?: number;
    riderCallReductionPct?: number;
    breakdownQuantities?: {
      locationCaptures: number;
      routeStops: number;
      podVerifications: number;
    };
  };
  adminMapLocations: Array<{
    id: string;
    code: string;
    latitude: number;
    longitude: number;
    landmarkText: string;
    confidenceScore: number;
    status: string;
    corridor: string;
    address?: string;
    type: string;
  }>;
  systemTelemetry: {
    status: string;
    uptimeSeconds: number;
    uptimeFormatted: string;
    database: string;
    router: string;
    webhookSuccessRatePct: number;
    workerQueue: string;
    isLockdownActive?: boolean;
  };
  recentActivity: {
    deliveries: any[];
    corrections: any[];
  };
}

export interface AdminLockdownStatus {
  isLockdownActive: boolean;
  emergencyRateLimitPerMin: number;
  reason?: string | null;
  updatedAt?: string;
  adminUser?: string;
}

export interface AdminPricingConfig {
  id?: string;
  baseLocationCaptureNgn: number;
  baseRouteOptimizationStopNgn: number;
  basePodVerificationNgn: number;
  starterMonthlyFeeNgn: number;
  growthMonthlyFeeNgn: number;
  enterpriseMonthlyFeeNgn: number;
  bulkDiscountPercentOver10k: number;
  bulkDiscountPercentOver50k: number;
  freeTrialDays?: number;
  autoSuspendNegativeBalanceHours?: number;
}

export interface AdminApiKeyRecord {
  id: string;
  keyPrefix: string;
  maskedKey: string;
  businessId: string;
  businessName: string;
  label: string;
  environment: 'production' | 'staging' | 'sandbox';
  status: 'ACTIVE' | 'REVOKED' | 'SUSPENDED';
  rateLimitPerMin: number;
  lastUsedAt: string;
  createdAt: string;
  allowedIps?: string[];
}

export interface AdminInvoiceRecord {
  id: string;
  invoiceNumber: string;
  businessId: string;
  businessName: string;
  amountNgn: number;
  period: string;
  status: 'PAID' | 'PENDING' | 'OVERDUE';
  paymentGateway: 'Paystack' | 'Interswitch' | 'Bank Transfer' | 'Prepaid Balance';
  generatedAt: string;
  paidAt?: string | null;
  itemBreakdown: {
    locationCaptures: number;
    routeStops: number;
    podVerifications: number;
  };
}

export interface AdminCorrectionItem {
  id: string;
  locationId?: string;
  businessName: string;
  trackingRef: string;
  landmarkText: string;
  originalGate?: string;
  reportedGate?: string;
  originalLat?: number;
  originalLng?: number;
  reportedLat?: number;
  reportedLng?: number;
  driftMeters: number;
  riderName: string;
  conflictType: 'PIN_DRIFT_HIGH' | 'GATE_DESCRIPTION_MISMATCH' | 'UNIT_PATH_CHANGE';
  severity: 'CRITICAL' | 'WARNING' | 'ROUTINE';
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  riderNote: string;
  timestamp: string;
}

export interface AdminAuditLog {
  id: string;
  adminUser: string;
  action: string;
  targetEntity: string;
  details: string;
  ipAddress: string;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'CRITICAL';
}

export interface SystemTelemetryData {
  dbLatencyMs: number;
  dbStatus: string;
  osrmStatus: string;
  osrmLatencyMs: number;
  webhookSuccessRatePct: number;
  gateways: AdminEdgeGateway[];
  uptimeSeconds: number;
  activePoolConns: number;
  redisBullMqStatus: string;
}
