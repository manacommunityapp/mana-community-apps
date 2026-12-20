export interface InteriorDesigner {
  id: number; userId: number; userName?: string; businessName?: string; bio?: string;
  verificationStatus: string; verifiedCredentialLevel?: string; avgRating?: number;
  totalReviews?: number;
  profileImageUrl?: string; serviceAreas?: string; portfolio?: string;
}
export interface InteriorQuoteLine {
  id: number; category: string; description: string; quantity: number; unit: string;
  unitPrice: number; lineTotal: number; catalogProductId?: number; procurementQuantity?: number;
}
export interface InteriorQuote {
  id: number; projectId: number; providerId: number; providerName: string; quotedAmount: number;
  estimatedDurationDays: number; status: string;
  versionNumber?: number; revisionRequested?: boolean; revisionNote?: string; revisionRequestedAt?: string;
  lineItems: InteriorQuoteLine[];
}
export interface InteriorSiteVisit {
  id: number; projectId: number; providerId: number; providerName?: string; residentId: number;
  scheduledDate: string; timeSlot?: string; status: string; visitNotes?: string;
  measurementsSummary?: string; createdAt?: string; updatedAt?: string;
}
export interface InteriorWorkOrder {
  id: number; status: string; providerId?: number; providerName?: string;
  scheduledStart?: string; scheduledEnd?: string; actualStart?: string; actualEnd?: string;
  completionNotes?: string; checklistItems?: string; materialsUsed?: string;
  residentSignoff?: boolean; signoffAt?: string;
}
export interface InteriorReview {
  id: number; rating: number; qualityRating?: number; punctualityRating?: number; behaviorRating?: number;
  comment?: string; providerResponse?: string; createdAt?: string;
}
export interface InteriorProjectAttachment {
  id: number; fileName: string; fileUrl: string; attachmentType?: string;
}
export interface InteriorProject {
  id: number; title: string; status: string; propertyType: string; homeSize: string; locality: string;
  stylePreference?: string; focusAreas: string[]; budgetMin?: number; budgetMax?: number; projectScope: string;
  preferredDate?: string; invitedDesignerIds: number[]; quotes: InteriorQuote[]; milestoneApprovals: string[];
  workOrder?: InteriorWorkOrder | null; review?: InteriorReview | null;
  attachments?: InteriorProjectAttachment[]; siteVisits?: InteriorSiteVisit[];
}
export interface SavedInspiration {
  id: number; projectId?: number; sourceUrl: string; imageUrl?: string; title?: string; notes?: string; tags?: string;
}
export interface InteriorChangeRequest {
  id: number; projectId: number; proposedBy: number; description: string; scopeDelta?: string;
  priceDelta?: number; proposedStartDate?: string; proposedEndDate?: string; status: string; decisionNote?: string;
}
export interface InteriorPaymentMilestone {
  id: number; projectId: number; providerId: number; title: string; amount: number; dueDate?: string; status: string;
  workMilestoneId?: string; razorpayOrderId?: string; razorpayPaymentId?: string; invoiceReference?: string; invoiceUrl?: string;
}
export interface InteriorCredential {
  id: number; providerId: number; providerName?: string; credentialLevel: string; issuer?: string;
  licenseNumber?: string; documentUrl?: string; notes?: string; status: string; reviewNote?: string; reviewedAt?: string;
}
