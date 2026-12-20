export interface StaffGateScanResult {
  staffUuid: string;
  displayName: string;
  primaryCategory: string;
  localBadgeId: string;
  gateState: 'IN' | 'OUT';
  notifiedResidentsCount: number;
  notifiedFlatIds: number[];
  message: string;
}

export interface CrossSocietyStaffProfile {
  staffUuid: string;
  displayName: string;
  primaryCategory: string;
  maskedPhone: string;
  aggregateRating: number;
  totalReviews: number;
  affiliatedCommunities: string[];
}
