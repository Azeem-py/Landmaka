import api from '../api';

export interface CustomerProfile {
  id: string;
  phoneNumber: string;
  email: string | null;
  fullName: string | null;
  savedLocations?: CustomerSavedLocation[];
  consents?: CustomerConsentItem[];
}

export interface CustomerSavedLocation {
  id: string;
  customerId: string;
  label: string;
  isDefault: boolean;
  latitude: number;
  longitude: number;
  landmarkText: string;
  gateDescription?: string | null;
  unitPath?: string | null;
  photoUrl?: string | null;
  deliveryNotes?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerConsentItem {
  id: string;
  customerId: string;
  merchantId: string;
  customerLocationId?: string | null;
  status: 'PENDING' | 'GRANTED' | 'REVOKED' | 'EXPIRED';
  channel: string;
  inviteEmail?: string | null;
  grantedAt?: string | null;
  revokedAt?: string | null;
  createdAt: string;
  merchant: {
    id: string;
    name: string;
    category?: string | null;
    corridor?: string | null;
  };
  customerLocation?: CustomerSavedLocation | null;
}

export interface PendingConsentDetails {
  id: string;
  consentToken: string;
  status: string;
  channel: string;
  customer: {
    id: string;
    phoneNumber: string;
    fullName: string | null;
    email: string | null;
  };
  merchant: {
    id: string;
    name: string;
    category?: string | null;
    corridor?: string | null;
  };
  customerLocation?: CustomerSavedLocation | null;
}

export const customerService = {
  // Auth
  async requestOtp(identifier: string, name?: string) {
    const res = await api.post('/api/v1/customer/auth/request-otp', { identifier, name });
    return res.data;
  },

  async verifyOtp(identifier: string, code: string, name?: string) {
    const res = await api.post('/api/v1/customer/auth/verify-otp', { identifier, code, name });
    if (res.data.token && typeof window !== 'undefined') {
      localStorage.setItem('lm_customer_token', res.data.token);
      localStorage.setItem('lm_customer_profile', JSON.stringify(res.data.customer));
    }
    return res.data;
  },

  async getMe(): Promise<CustomerProfile> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('lm_customer_token') : null;
    const res = await api.get('/api/v1/customer/auth/me', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return res.data;
  },

  async updateProfile(data: { fullName?: string; email?: string }) {
    const token = typeof window !== 'undefined' ? localStorage.getItem('lm_customer_token') : null;
    const res = await api.patch('/api/v1/customer/auth/profile', data, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return res.data;
  },

  async logout() {
    try {
      await api.post('/api/v1/customer/auth/logout');
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('lm_customer_token');
        localStorage.removeItem('lm_customer_profile');
      }
    }
  },

  // Saved Locations
  async getLocations(): Promise<CustomerSavedLocation[]> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('lm_customer_token') : null;
    const res = await api.get('/api/v1/customer/locations', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return res.data;
  },

  async createLocation(data: {
    label: string;
    latitude: number;
    longitude: number;
    landmarkText: string;
    gateDescription?: string;
    unitPath?: string;
    deliveryNotes?: string;
    isDefault?: boolean;
  }): Promise<CustomerSavedLocation> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('lm_customer_token') : null;
    const res = await api.post('/api/v1/customer/locations', data, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return res.data;
  },

  async updateLocation(
    id: string,
    data: Partial<CustomerSavedLocation>
  ): Promise<CustomerSavedLocation> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('lm_customer_token') : null;
    const res = await api.patch(`/api/v1/customer/locations/${id}`, data, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return res.data;
  },

  async deleteLocation(id: string) {
    const token = typeof window !== 'undefined' ? localStorage.getItem('lm_customer_token') : null;
    const res = await api.delete(`/api/v1/customer/locations/${id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return res.data;
  },

  // Consents
  async getConsents(): Promise<CustomerConsentItem[]> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('lm_customer_token') : null;
    const res = await api.get('/api/v1/customer/consents', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return res.data;
  },

  async revokeConsent(consentId: string) {
    const token = typeof window !== 'undefined' ? localStorage.getItem('lm_customer_token') : null;
    const res = await api.post(`/api/v1/customer/consents/${consentId}/revoke`, {}, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return res.data;
  },

  // Consent Email Signing Flow
  async getConsentDetails(token: string): Promise<PendingConsentDetails> {
    const res = await api.get(`/api/v1/customer/consent/${token}`);
    return res.data;
  },

  async signConsent(data: {
    consentToken: string;
    fullName?: string;
    label?: string;
    landmarkText?: string;
    gateDescription?: string;
    unitPath?: string;
    latitude?: number;
    longitude?: number;
    deliveryNotes?: string;
  }) {
    const res = await api.post('/api/v1/customer/consent/sign', data);
    if (res.data.token && typeof window !== 'undefined') {
      localStorage.setItem('lm_customer_token', res.data.token);
      localStorage.setItem('lm_customer_profile', JSON.stringify(res.data.customer));
    }
    return res.data;
  },

  // Public Delivery Pass (WhatsApp / Riders)
  async getPublicPass(tokenOrId: string) {
    const res = await api.get(`/api/v1/customer/pass/${tokenOrId}`);
    return res.data;
  },

  // Merchant B2B2C API calls (used by checkout widget)
  async merchantLookup(phoneNumber: string, apiKey?: string) {
    const headers = apiKey ? { 'x-api-key': apiKey } : {};
    const res = await api.post('/api/v1/merchants/b2b2c/lookup', { phoneNumber }, { headers });
    return res.data;
  },

  async merchantRequestConsent(data: {
    phoneNumber: string;
    customerEmail?: string;
    customerName?: string;
    landmarkText?: string;
    gateDescription?: string;
    unitPath?: string;
    latitude?: number;
    longitude?: number;
    deliveryNotes?: string;
  }, apiKey?: string) {
    const headers = apiKey ? { 'x-api-key': apiKey } : {};
    const res = await api.post('/api/v1/merchants/b2b2c/request-consent', data, { headers });
    return res.data;
  },

  async merchantVerifyConsent(data: {
    phoneNumber: string;
    code?: string;
    consentToken?: string;
    customerLocationId?: string;
  }, apiKey?: string) {
    const headers = apiKey ? { 'x-api-key': apiKey } : {};
    const res = await api.post('/api/v1/merchants/b2b2c/verify-consent', data, { headers });
    return res.data;
  },
};

export default customerService;
