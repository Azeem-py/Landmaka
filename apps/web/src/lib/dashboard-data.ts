export interface DeliveryRecord {
  id: string;
  trackingReference: string;
  recipientName: string;
  landmarkText: string;
  gateDescription?: string;
  latitude: number;
  longitude: number;
  riderName: string;
  riderVehicle: string;
  status: 'DELIVERED' | 'EN_ROUTE' | 'ASSIGNED' | 'FAILED';
  confidenceScore: number;
  statusCategory: 'TRUSTED' | 'UNVERIFIED' | 'FLAGGED';
  timeAgo: string;
  callAttempts: number;
  podGeotag?: string;
  podPhotoUrl?: string;
  otpVerified?: boolean;
}

export interface CapturedLocationRecord {
  id: string;
  landmarkText: string;
  gateDescription?: string;
  unitPath?: string;
  photoUrl?: string;
  latitude: number;
  longitude: number;
  confidenceScore: number;
  status: 'TRUSTED' | 'UNVERIFIED' | 'FLAGGED';
  contactName?: string;
  contactPhone?: string;
  versionsCount: number;
  verifiedCount: number;
  createdAt: string;
}
