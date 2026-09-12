import api from './api';

export interface RiderTaskItem {
  id: string;
  trackingReference: string;
  status: 'PENDING' | 'DISPATCHED' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED' | 'RESCHEDULED';
  recipientName: string;
  recipientPhone?: string | null;
  isBaseline: boolean;
  callAttempts: number;
  expectedOtpRequired: boolean;
  notes?: string | null;
  dispatchedAt?: string | null;
  completedAt?: string | null;
  merchant: {
    id: string;
    name: string;
    slug?: string | null;
  };
  location?: {
    id: string;
    latitude: number;
    longitude: number;
    landmarkText: string;
    gateDescription?: string | null;
    unitPath?: string | null;
    photoUrl?: string | null;
    confidenceScore?: number;
    status?: string;
  } | null;
  proof?: {
    id: string;
    verificationHash: string;
    statusCategory: string;
    otpVerified: boolean;
    podPhotoUrl?: string | null;
    createdAt: string;
  } | null;
}

export interface ActiveTaskSummary {
  id: string;
  trackingReference: string;
  status: string;
  recipientName: string;
  recipientPhone?: string | null;
  landmarkText: string;
  gateDescription?: string | null;
  photoUrl?: string | null;
  merchantName: string;
  createdAt: string;
  expectedOtpRequired: boolean;
}

export interface CompleteRiderTaskPayload {
  otpCode?: string;
  podPhotoUrl?: string;
  latitude?: number;
  longitude?: number;
  geotag?: string;
  callAttempts?: number;
  riderName?: string;
  riderVehicle?: string;
  notes?: string;
}

export interface CompleteRiderTaskResult {
  success: boolean;
  message: string;
  proof: {
    id: string;
    verificationHash: string;
    statusCategory: string;
    otpVerified: boolean;
    podPhotoUrl?: string | null;
    createdAt: string;
  };
  certificate: {
    verificationHash: string;
    trackingReference: string;
    timestamp: string;
    statusCategory: string;
    otpVerified: boolean;
  };
}

export interface FailRiderTaskPayload {
  failureReason:
    | 'COULD_NOT_LOCATE_ADDRESS'
    | 'CUSTOMER_UNREACHABLE'
    | 'CUSTOMER_UNAVAILABLE'
    | 'RESTRICTED_ACCESS_GATE'
    | 'OTHER';
  notes?: string;
  callAttempts?: number;
}

export interface RiderCorrectionPayload {
  reportedGate: string;
  originalGate?: string;
  pinDriftMeters?: number;
  riderName?: string;
  riderConfidence?: number;
}

export const riderService = {
  async getTask(idOrRef: string): Promise<RiderTaskItem> {
    const { data } = await api.get<RiderTaskItem>(`/api/v1/rider/tasks/${encodeURIComponent(idOrRef)}`);
    return data;
  },

  async listActiveTasks(search?: string): Promise<ActiveTaskSummary[]> {
    const { data } = await api.get<ActiveTaskSummary[]>('/api/v1/rider/tasks', {
      params: search ? { search } : undefined,
    });
    return data;
  },

  async updateStatus(idOrRef: string, status: 'IN_TRANSIT' | 'DISPATCHED') {
    const { data } = await api.patch(`/api/v1/rider/tasks/${encodeURIComponent(idOrRef)}/status`, {
      status,
    });
    return data;
  },

  async completeTask(idOrRef: string, payload: CompleteRiderTaskPayload): Promise<CompleteRiderTaskResult> {
    const { data } = await api.post<CompleteRiderTaskResult>(
      `/api/v1/rider/tasks/${encodeURIComponent(idOrRef)}/complete`,
      payload,
    );
    return data;
  },

  async failTask(idOrRef: string, payload: FailRiderTaskPayload) {
    const { data } = await api.post(
      `/api/v1/rider/tasks/${encodeURIComponent(idOrRef)}/fail`,
      payload,
    );
    return data;
  },

  async submitCorrection(idOrRef: string, payload: RiderCorrectionPayload) {
    const { data } = await api.post(
      `/api/v1/rider/tasks/${encodeURIComponent(idOrRef)}/correction`,
      payload,
    );
    return data;
  },

  async uploadPhoto(base64Data: string, filename?: string): Promise<{ url: string; filename: string }> {
    const { data } = await api.post<{ url: string; filename: string }>('/api/v1/rider/upload', {
      data: base64Data,
      filename,
    });
    return data;
  },
};
