export type SupplierVerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
export type RFQStatus = 'DRAFT' | 'OPEN' | 'QUOTES_RECEIVED' | 'COMPARING' | 'AWARDED' | 'CANCELLED' | 'CLOSED';
export type QuoteStatus = 'SUBMITTED' | 'SHORTLISTED' | 'AWARDED' | 'REJECTED' | 'WITHDRAWN';
export type POStatus = 'DRAFT' | 'SENT' | 'ACKNOWLEDGED' | 'FULFILLED' | 'PARTIAL' | 'CANCELLED';
export type ProcurementCategory =
  | 'CLEANING_SUPPLIES' | 'ELECTRICAL' | 'PLUMBING' | 'OFFICE_SUPPLIES'
  | 'GARDENING' | 'SECURITY_EQUIPMENT' | 'FURNITURE' | 'IT_EQUIPMENT'
  | 'FOOD_BEVERAGE' | 'MAINTENANCE' | 'PACKAGING' | 'OTHER';

export interface SupplierProfile {
  id: number;
  businessName: string;
  contactPerson: string;
  mobile: string;
  email: string;
  gstNumber?: string;
  pan?: string;
  address: string;
  city: string;
  pincode: string;
  categories: ProcurementCategory[];
  serviceArea: string[];
  verificationStatus: SupplierVerificationStatus;
  rating: number;
  reviewCount: number;
  fulfillmentRate: number;
  onTimeRate: number;
  totalOrders: number;
  description?: string;
  logoUrl?: string;
  certifications?: string[];
  createdAt: string;
}

export interface SupplierProduct {
  id: number;
  supplierId: number;
  supplierName: string;
  name: string;
  description?: string;
  category: ProcurementCategory;
  unit: string;
  wholesalePrice: number;
  retailPrice?: number;
  moq: number;
  maxOrderQty?: number;
  gstPercent: number;
  leadTimeDays: number;
  inStock: boolean;
  imageUrl?: string;
  specifications?: Record<string, string>;
  createdAt: string;
}

export interface RFQItem {
  id?: number;
  productName: string;
  description?: string;
  category: ProcurementCategory;
  unit: string;
  quantity: number;
  targetPricePerUnit?: number;
  specifications?: string;
}

export interface ProcurementRFQ {
  id: number;
  rfqNumber: string;
  title: string;
  description?: string;
  status: RFQStatus;
  communityId: number;
  requestedBy: string;
  items: RFQItem[];
  deliveryLocation: string;
  deliveryDeadline: string;
  quotationDeadline: string;
  estimatedValue?: number;
  approvedBudget?: number;
  invitedSupplierIds?: number[];
  quotesReceived: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierQuoteItem {
  rfqItemId?: number;
  productName: string;
  unit: string;
  quantity: number;
  pricePerUnit: number;
  gstPercent: number;
  totalPrice: number;
  leadTimeDays: number;
  notes?: string;
}

export interface SupplierQuote {
  id: number;
  rfqId: number;
  supplierId: number;
  supplierName: string;
  supplierRating: number;
  status: QuoteStatus;
  items: SupplierQuoteItem[];
  subTotal: number;
  gstAmount: number;
  deliveryCharge: number;
  grandTotal: number;
  validUntil: string;
  deliveryDate: string;
  paymentTerms: string;
  notes?: string;
  score?: number;
  createdAt: string;
}

export interface PurchaseOrder {
  id: number;
  poNumber: string;
  rfqId?: number;
  rfqNumber?: string;
  supplierId: number;
  supplierName: string;
  status: POStatus;
  items: SupplierQuoteItem[];
  subTotal: number;
  gstAmount: number;
  deliveryCharge: number;
  grandTotal: number;
  deliveryDeadline: string;
  deliveryAddress: string;
  paymentTerms: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProcurementStats {
  totalRFQs: number;
  activeRFQs: number;
  totalPOs: number;
  totalSpend: number;
  totalSavings: number;
  activeSuppliers: number;
  avgQuotesPerRFQ: number;
}

export interface CreateRFQPayload {
  title: string;
  description?: string;
  items: Omit<RFQItem, 'id'>[];
  deliveryLocation: string;
  deliveryDeadline: string;
  quotationDeadline: string;
  estimatedValue?: number;
  approvedBudget?: number;
  notes?: string;
}

export interface QuoteComparisonRow {
  itemName: string;
  unit: string;
  quantity: number;
  quotes: Array<{
    supplierId: number;
    supplierName: string;
    pricePerUnit: number;
    total: number;
    leadDays: number;
  }>;
}

// Phase 2 ──────────────────────────────────────────────────────────────────

export interface CreateSupplierPayload {
  businessName: string;
  contactPerson: string;
  mobile: string;
  email?: string;
  gstNumber?: string;
  address: string;
  city: string;
  pincode: string;
  categories: string;
  serviceArea?: string;
  description?: string;
}

export interface CreateProductPayload {
  name: string;
  description?: string;
  category: ProcurementCategory;
  unit: string;
  wholesalePrice: number;
  retailPrice?: number;
  moq: number;
  gstPercent: number;
  leadTimeDays: number;
}

export interface QuoteItemSubmit {
  rfqItemId?: number;
  productName: string;
  unit: string;
  quantity: number;
  pricePerUnit: number;
  gstPercent: number;
  leadTimeDays: number;
  notes?: string;
}

export interface SubmitQuotePayload {
  supplierId: number;
  items: QuoteItemSubmit[];
  deliveryCharge?: number;
  validUntil: string;
  deliveryDate: string;
  paymentTerms?: string;
  notes?: string;
}

export interface CategorySpend {
  category: string;
  spend: number;
  poCount: number;
}

export interface SupplierSpend {
  supplierId: number;
  supplierName: string;
  spend: number;
  poCount: number;
}

export interface ProcurementAnalytics {
  totalSpend: number;
  totalSavings: number;
  savingsRate: number;
  categorySpend: CategorySpend[];
  topSuppliers: SupplierSpend[];
  totalRFQs: number;
  awardedRFQs: number;
  avgQuotesPerRFQ: number;
  pendingPOValue: number;
}

// Phase 4: BulkBuy Campaigns ──────────────────────────────────────────────

export type BulkBuyCampaignStatus = 'DRAFT' | 'ACTIVE' | 'COMMITTED' | 'AWARDED' | 'CLOSED' | 'CANCELLED';
export type CommitmentStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED';

export interface BulkBuyPriceTier {
  minQuantity: number;
  pricePerUnit: number;
}

export interface BulkBuyCampaign {
  id: number;
  title: string;
  description?: string;
  productName: string;
  category: ProcurementCategory;
  unit: string;
  minOrderQuantity: number;
  targetQuantity?: number;
  currentQuantity: number;
  priceTiers: BulkBuyPriceTier[];
  currentEffectivePrice?: number;
  retailPrice?: number;
  supplierId?: number;
  supplierName?: string;
  deadlineDate: string;
  deliveryDate?: string;
  status: BulkBuyCampaignStatus;
  commitmentCount: number;
  communityId: number;
  createdBy?: string;
  myCommitmentQuantity?: number;
  myCommitmentId?: number;
  createdAt: string;
  crossCommunity?: boolean;
  participatingCommunityIds?: string;
}

export interface BulkBuyCommitment {
  id: number;
  campaignId: number;
  userId: number;
  userName: string;
  quantity: number;
  pricePerUnit: number;
  totalAmount: number;
  status: CommitmentStatus;
  createdAt: string;
  communityId?: number;
}

export interface CreateBulkBuyCampaignPayload {
  title: string;
  description?: string;
  productName: string;
  category: ProcurementCategory;
  unit: string;
  minOrderQuantity: number;
  targetQuantity?: number;
  priceTiers: BulkBuyPriceTier[];
  retailPrice?: number;
  deadlineDate: string;
  deliveryDate?: string;
  crossCommunity?: boolean;
}

export interface CommitToCampaignPayload {
  quantity: number;
}

// Phase 5: Reverse Auction ───────────────────────────────────────────────────

export type AuctionBidStatus = 'ACTIVE' | 'WITHDRAWN' | 'AWARDED';

export interface AuctionBid {
  id: number;
  rfqId: number;
  supplierId?: number;
  supplierName: string;
  bidAmount: number;
  deliveryDays?: number;
  notes?: string;
  status: AuctionBidStatus;
  rank: number;
  isMyBid: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuctionRFQ {
  id: number;
  rfqNumber: string;
  title: string;
  description?: string;
  status: RFQStatus;
  communityId: number;
  requestedBy: string;
  primaryItem: string;
  deliveryLocation: string;
  deliveryDeadline: string;
  quotationDeadline: string;
  auctionDeadline?: string;
  reservePrice?: number;
  estimatedValue?: number;
  bidCount: number;
  lowestBid?: number;
  myBid?: AuctionBid;
  createdAt: string;
}

export interface PlaceAuctionBidPayload {
  bidAmount: number;
  deliveryDays?: number;
  notes?: string;
}

export interface EnableAuctionPayload {
  auctionDeadline: string;
  reservePrice?: number;
}

// Phase 7: Purchase Calendar ─────────────────────────────────────────────────

export type CalendarFrequency = 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'BIANNUAL' | 'ANNUAL';

export interface PurchaseCalendarEntry {
  id: number;
  title: string;
  description?: string;
  category: ProcurementCategory;
  frequency: CalendarFrequency;
  unit: string;
  quantity: number;
  estimatedBudget?: number;
  deliveryLocation?: string;
  nextDueDate: string;
  lastRfqDate?: string;
  lastRfqId?: number;
  isActive: boolean;
  communityId: number;
  notes?: string;
  createdBy?: string;
  createdAt: string;
}

export interface CreateCalendarEntryPayload {
  title: string;
  description?: string;
  category: ProcurementCategory;
  frequency: CalendarFrequency;
  unit: string;
  quantity: number;
  estimatedBudget?: number;
  deliveryLocation?: string;
  nextDueDate: string;
  notes?: string;
}

// Phase 8: Supplier Reliability ──────────────────────────────────────────────

export type PerformanceEventType =
  | 'DELIVERY_ON_TIME' | 'DELIVERY_LATE' | 'DELIVERY_PARTIAL'
  | 'DELIVERY_FAILED' | 'QUALITY_RATING' | 'QUOTE_RESPONSE';

export type ReliabilityTier = 'EXCELLENT' | 'GOOD' | 'AVERAGE' | 'POOR';

export interface SupplierPerformanceEvent {
  id: number;
  supplierId: number;
  poId?: number;
  rfqId?: number;
  communityId: number;
  eventType: PerformanceEventType;
  numericValue?: number;
  onTimeFlag?: boolean;
  notes?: string;
  recordedBy?: string;
  createdAt: string;
  supplierResponse?: string;
  supplierRespondedAt?: string;
}

export interface SupplierReliabilityScore {
  supplierId: number;
  supplierName: string;
  totalDeliveries: number;
  onTimeDeliveries: number;
  onTimeRate: number;
  fulfillmentRate: number;
  avgQualityScore: number;
  reliabilityScore: number;
  tier: ReliabilityTier;
}

export interface RecordPerformancePayload {
  poId?: number;
  rfqId?: number;
  eventType: PerformanceEventType;
  numericValue?: number;
  notes?: string;
}

// Phase 9: Mana Buddy AI + Reorder + Savings ─────────────────────────────────

export type ReorderUrgency = 'OVERDUE' | 'URGENT' | 'DUE_SOON' | 'UPCOMING';

export interface ReorderSuggestion {
  calendarEntryId: number;
  title: string;
  category: ProcurementCategory;
  unit: string;
  quantity: number;
  estimatedBudget?: number;
  nextDueDate: string;
  lastRfqDate?: string;
  daysSinceLastOrder: number;
  frequency: string;
  urgency: ReorderUrgency;
}

export interface SavingsEvent {
  rfqId: number;
  rfqNumber: string;
  title: string;
  quoteCount: number;
  awardedAmount: number;
  estimatedValue?: number;
  savings: number;
  winningSupplier: string;
  createdAt: string;
}

export interface CategorySavings {
  category: string;
  savings: number;
}

export interface SavingsDashboard {
  totalSavings: number;
  totalSpend: number;
  savingsRate: number;
  awardedRFQs: number;
  competitiveBids: number;
  categorySavings: CategorySavings[];
  topSavingsEvents: SavingsEvent[];
}

export interface BuddyRFQDraft {
  title: string;
  items: Array<{
    productName: string;
    category: ProcurementCategory;
    unit: string;
    quantity: number;
    targetPricePerUnit?: number;
    specifications?: string;
  }>;
  deliveryLocation: string;
  deliveryDeadline: string;
  quotationDeadline: string;
  estimatedValue?: number;
  notes?: string;
}

// Closed-loop GRN, Invoices & MSME Finance Connect ──────────────────────────────

export interface ProcurementGoodsReceipt {
  id: number;
  grnNumber: string;
  poId: number;
  poNumber: string;
  supplierId: number;
  communityId: number;
  receivedQuantity: number;
  rejectedQuantity: number;
  deliveryChallan?: string;
  vehicleNumber?: string;
  proofUrl?: string;
  inspectionNotes?: string;
  returnReason?: string;
  status: 'RECEIVED' | 'PARTIAL' | 'RETURNED' | string;
  receivedBy: string;
  receivedAt: string;
  createdAt: string;
}

export interface CreateGoodsReceiptPayload {
  receivedQuantity: number;
  rejectedQuantity?: number;
  deliveryChallan?: string;
  vehicleNumber?: string;
  proofUrl?: string;
  inspectionNotes?: string;
  returnReason?: string;
  status?: string;
  markFulfilled?: boolean;
  deliveryOutcome?: PerformanceEventType;
  qualityRating?: number;
}

export interface ProcurementSupplierInvoice {
  id: number;
  invoiceNumber: string;
  poId: number;
  poNumber: string;
  supplierId: number;
  communityId: number;
  invoiceDate: string;
  subTotal: number;
  gstAmount: number;
  totalAmount: number;
  attachmentUrl?: string;
  paymentVoucherRef?: string;
  status: 'PENDING' | 'APPROVED' | 'PAID' | 'DISPUTED' | string;
  notes?: string;
  submittedBy?: string;
  approvedBy?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupplierInvoicePayload {
  invoiceNumber: string;
  invoiceDate?: string;
  subTotal?: number;
  gstAmount?: number;
  totalAmount?: number;
  attachmentUrl?: string;
  paymentVoucherRef?: string;
  notes?: string;
}

export interface FinanceEligibilityCheck {
  label: string;
  met: boolean;
  detail: string;
}

export interface MsmeFinanceEligibility {
  ready: boolean;
  fulfilledPOs: number;
  totalPOs: number;
  totalSpend: number;
  activeSuppliers: number;
  checks: FinanceEligibilityCheck[];
}

export type FinanceApplicationStatus =
  | 'REQUESTED'
  | 'DOCUMENTS_SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'DISBURSED'
  | 'REJECTED'
  | 'CANCELLED';

export interface MsmeFinanceApplication {
  id: number;
  communityId: number;
  applicantUserId: number;
  applicantName: string;
  applicantPhone?: string;
  productId: string;
  productTitle: string;
  partnerName: string;
  requestedAmount?: number;
  tenureMonths?: number;
  gstNumber?: string;
  notes?: string;
  status: FinanceApplicationStatus | string;
  partnerReference?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFinanceApplicationPayload {
  productId: string;
  productTitle: string;
  partnerName: string;
  requestedAmount?: number;
  tenureMonths?: number;
  gstNumber?: string;
  applicantPhone?: string;
  notes?: string;
}
