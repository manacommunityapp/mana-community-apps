import type { MobileNodAppId } from './nodService';

export interface MobileNodModuleSpec {
  moduleKey: string;
  label: string;
  workflowSlug: string;
  defaultSummary: string;
  trustCheckDefaults?: {
    financialImpactInr?: number;
    broadcastsToCommunity?: boolean;
    mutatesLegalOrKyc?: boolean;
    isClinicalOrEmergency?: boolean;
    isDestructive?: boolean;
  };
}

/**
 * Exhaustive module-to-Nod catalog covering every route group under
 * packages/shared/app/ (all 120 modules).
 */
export const MOBILE_MODULE_CATALOG: Record<string, MobileNodModuleSpec> = {
  academy: {
    moduleKey: 'academy',
    label: 'Academy & Classes',
    workflowSlug: 'academy-enrollment',
    defaultSummary: 'Manage academy batches, enrollments, and attendance',
  },
  access: {
    moduleKey: 'access',
    label: 'Access Control',
    workflowSlug: 'smart-turnstile-access-review',
    defaultSummary: 'Audit biometric, RFID, and turnstile access permissions',
    trustCheckDefaults: { mutatesLegalOrKyc: true },
  },
  admin: {
    moduleKey: 'admin',
    label: 'Community Admin',
    workflowSlug: 'admin-operations',
    defaultSummary: 'Coordinate society admin actions and committee tasks',
  },
  'admin-role': {
    moduleKey: 'admin-role',
    label: 'Role Switching',
    workflowSlug: 'admin-operations',
    defaultSummary: 'Inspect active community roles and delegated permissions',
  },
  'ai-chat': {
    moduleKey: 'ai-chat',
    label: 'AI Assistant',
    workflowSlug: 'mobile-ai-assistant',
    defaultSummary: 'Converse with Nod using society context and guardrails',
  },
  amc: {
    moduleKey: 'amc',
    label: 'AMC Contracts',
    workflowSlug: 'maintenance-schedule',
    defaultSummary: 'Track annual maintenance contracts and SLA renewals',
    trustCheckDefaults: { financialImpactInr: 25000 },
  },
  amenity: {
    moduleKey: 'amenity',
    label: 'Amenity Pass',
    workflowSlug: 'amenity-booking-conflict-resolver',
    defaultSummary: 'Check amenity bookings, QR passes, and slot availability',
  },
  analytics: {
    moduleKey: 'analytics',
    label: 'Analytics Hub',
    workflowSlug: 'analytics-kpi-advisor',
    defaultSummary: 'Summarize operational KPIs and anomaly alerts',
  },
  auction: {
    moduleKey: 'auction',
    label: 'Sports Auctions',
    workflowSlug: 'auction-integrity',
    defaultSummary: 'Review player auction bids and purse compliance',
  },
  auth: {
    moduleKey: 'auth',
    label: 'Identity & Auth',
    workflowSlug: 'auth-audit',
    defaultSummary: 'Inspect login anomalies and active device sessions',
    trustCheckDefaults: { mutatesLegalOrKyc: true },
  },
  automation: {
    moduleKey: 'automation',
    label: 'Automation Rules',
    workflowSlug: 'scheduled-reports',
    defaultSummary: 'Inspect triggered n8n workflows and rule schedules',
  },
  bazaar: {
    moduleKey: 'bazaar',
    label: 'Community Bazaar',
    workflowSlug: 'marketplace-listing-screener',
    defaultSummary: 'Screen bazaar listings and neighbour inquiries',
  },
  bbps: {
    moduleKey: 'bbps',
    label: 'BBPS Utility Bills',
    workflowSlug: 'bill-pay-helper',
    defaultSummary: 'Prepare utility bill fetches and payment reminders',
    trustCheckDefaults: { financialImpactInr: 5000 },
  },
  'bus-crew': {
    moduleKey: 'bus-crew',
    label: 'School Bus Crew',
    workflowSlug: 'school-bus-delay-notifier',
    defaultSummary: 'Coordinate school bus boarding and guardian route alerts',
    trustCheckDefaults: { broadcastsToCommunity: true },
  },
  calendar: {
    moduleKey: 'calendar',
    label: 'Calendar & Schedule',
    workflowSlug: 'event-proposal-screener',
    defaultSummary: 'Review upcoming society calendar slots and conflicts',
  },
  chat: {
    moduleKey: 'chat',
    label: 'Community Chat',
    workflowSlug: 'community-feed-moderator',
    defaultSummary: 'Draft replies or moderate flagged chat threads',
    trustCheckDefaults: { broadcastsToCommunity: true },
  },
  'child-security': {
    moduleKey: 'child-security',
    label: 'Child Exit Security',
    workflowSlug: 'safety-child-exit-gate-verifier',
    defaultSummary: 'Verify guardian approval for unattended child gate exits',
    trustCheckDefaults: { isClinicalOrEmergency: true },
  },
  clubhouse: {
    moduleKey: 'clubhouse',
    label: 'Clubhouse',
    workflowSlug: 'amenity-booking-conflict-resolver',
    defaultSummary: 'Manage clubhouse reservations and member entry passes',
  },
  commerce: {
    moduleKey: 'commerce',
    label: 'Commerce Storefront',
    workflowSlug: 'vendor-pos-ops',
    defaultSummary: 'Review storefront catalog, pricing, and orders',
  },
  community: {
    moduleKey: 'community',
    label: 'Community Feed',
    workflowSlug: 'community-feed-moderator',
    defaultSummary: 'Triage resident community posts and polls',
  },
  commute: {
    moduleKey: 'commute',
    label: 'Carpool & Commute',
    workflowSlug: 'commute-ride-helper',
    defaultSummary: 'Coordinate office carpool schedules and pickup status',
  },
  cpn: {
    moduleKey: 'cpn',
    label: 'CPN Network',
    workflowSlug: 'networking-matchmaker',
    defaultSummary: 'Connect community professionals across trusted groups',
  },
  cpos: {
    moduleKey: 'cpos',
    label: 'CPOS Leasing & CRM',
    workflowSlug: 'cpos-tenant-kyc-compliance-screener',
    defaultSummary: 'Run tenant KYC screening and lease compliance checks',
    trustCheckDefaults: { mutatesLegalOrKyc: true },
  },
  'daily-basket': {
    moduleKey: 'daily-basket',
    label: 'Daily Basket',
    workflowSlug: 'fresh-order-ops',
    defaultSummary: 'Review recurring morning essentials subscriptions',
  },
  'daily-help': {
    moduleKey: 'daily-help',
    label: 'Daily Help & Maids',
    workflowSlug: 'safety-staff-kyc-attendance-guardian',
    defaultSummary: 'Verify domestic staff attendance and gate passes',
    trustCheckDefaults: { mutatesLegalOrKyc: true },
  },
  delivery: {
    moduleKey: 'delivery',
    label: 'Gate Deliveries',
    workflowSlug: 'delivery-gate-verify',
    defaultSummary: 'Coordinate parcel handoffs and delivery entry logs',
  },
  'device-mode': {
    moduleKey: 'device-mode',
    label: 'Kiosk & Device Mode',
    workflowSlug: 'iot-access-hardware-health',
    defaultSummary: 'Configure shared gate tablet or kiosk device modes',
    trustCheckDefaults: { isDestructive: true },
  },
  devices: {
    moduleKey: 'devices',
    label: 'Linked Devices',
    workflowSlug: 'auth-audit',
    defaultSummary: 'Review registered mobile and gate hardware devices',
  },
  discover: {
    moduleKey: 'discover',
    label: 'Discover Community',
    workflowSlug: 'community-bylaws-info-guide',
    defaultSummary: 'Explore verified neighbourhood services and clubs',
  },
  documents: {
    moduleKey: 'documents',
    label: 'Document Vault',
    workflowSlug: 'receipt-parse',
    defaultSummary: 'Parse uploaded lease documents and statutory notices',
  },
  education: {
    moduleKey: 'education',
    label: 'Education & LMS',
    workflowSlug: 'academy-enrollment',
    defaultSummary: 'Review student coursework, notices, and attendance',
  },
  emergency: {
    moduleKey: 'emergency',
    label: 'Emergency SOS',
    workflowSlug: 'emergency-triage',
    defaultSummary: 'Summarize emergency responders (bypasses AI delay)',
    trustCheckDefaults: { isClinicalOrEmergency: true },
  },
  'event-admin': {
    moduleKey: 'event-admin',
    label: 'Event Administration',
    workflowSlug: 'event-proposal-screener',
    defaultSummary: 'Approve event budgets, booths, and volunteer passes',
    trustCheckDefaults: { financialImpactInr: 15000 },
  },
  events: {
    moduleKey: 'events',
    label: 'Community Events',
    workflowSlug: 'event-rsvp-check',
    defaultSummary: 'Check event schedule, RSVPs, and digital passes',
  },
  experiences: {
    moduleKey: 'experiences',
    label: 'Local Experiences',
    workflowSlug: 'community-bylaws-info-guide',
    defaultSummary: 'Discover curated weekend workshops and neighbourhood tours',
  },
  facilities: {
    moduleKey: 'facilities',
    label: 'Facilities & Booking',
    workflowSlug: 'amenity-booking-conflict-resolver',
    defaultSummary: 'Manage court, hall, and guest-room reservations',
  },
  fd: {
    moduleKey: 'fd',
    label: 'Fixed Deposits & Reserve',
    workflowSlug: 'finance-ops',
    defaultSummary: 'Review society or personal fixed-deposit maturities',
    trustCheckDefaults: { financialImpactInr: 50000 },
  },
  finance: {
    moduleKey: 'finance',
    label: 'Society Finance & Dues',
    workflowSlug: 'receipt-parse',
    defaultSummary: 'Reconcile dues, maintenance invoices, and ledger entries',
    trustCheckDefaults: { financialImpactInr: 25000 },
  },
  food: {
    moduleKey: 'food',
    label: 'Food & Canteen',
    workflowSlug: 'fresh-order-ops',
    defaultSummary: 'Track community kitchen orders and preparation queues',
  },
  forensics: {
    moduleKey: 'forensics',
    label: 'Access Forensics',
    workflowSlug: 'security-breach-audit',
    defaultSummary: 'Investigate anomaly logs and unusual entry trails',
    trustCheckDefaults: { mutatesLegalOrKyc: true },
  },
  forum: {
    moduleKey: 'forum',
    label: 'Discussion Forum',
    workflowSlug: 'community-feed-moderator',
    defaultSummary: 'Summarize long forum threads and flag policy violations',
  },
  fresh: {
    moduleKey: 'fresh',
    label: 'Mana Fresh Groceries',
    workflowSlug: 'fresh-order-ops',
    defaultSummary: 'Track produce freshness batches and slot deliveries',
  },
  'fresh-kitchen': {
    moduleKey: 'fresh-kitchen',
    label: 'Fresh Kitchen',
    workflowSlug: 'fresh-order-ops',
    defaultSummary: 'Monitor daily meal subscriptions and kitchen prep',
  },
  gold: {
    moduleKey: 'gold',
    label: 'Digital Gold',
    workflowSlug: 'finance-ops',
    defaultSummary: 'Review digital gold savings summaries and receipts',
    trustCheckDefaults: { financialImpactInr: 10000 },
  },
  governance: {
    moduleKey: 'governance',
    label: 'Society Governance',
    workflowSlug: 'community-bylaws-info-guide',
    defaultSummary: 'Review bylaws, AGM resolutions, and voting quorums',
    trustCheckDefaults: { mutatesLegalOrKyc: true },
  },
  grocery: {
    moduleKey: 'grocery',
    label: 'Quick Grocery',
    workflowSlug: 'fresh-order-ops',
    defaultSummary: 'Coordinate pantry replenishment and local store orders',
  },
  'group-buying': {
    moduleKey: 'group-buying',
    label: 'Group Buying Deals',
    workflowSlug: 'group-buying-deal-audit',
    defaultSummary: 'Track bulk tier thresholds and neighbour commitments',
  },
  guard: {
    moduleKey: 'guard',
    label: 'Guard Console',
    workflowSlug: 'safety-visitor-screening-auditor',
    defaultSummary: 'Assist security guards with visitor & shift verification',
  },
  health: {
    moduleKey: 'health',
    label: 'Wellness & Health',
    workflowSlug: 'health-appointments-care-journey',
    defaultSummary: 'Prepare health appointment reminders and wellness logs',
    trustCheckDefaults: { isClinicalOrEmergency: true },
  },
  healthcare: {
    moduleKey: 'healthcare',
    label: 'Healthcare Clinic',
    workflowSlug: 'health-provider-operations',
    defaultSummary: 'Coordinate clinic schedules and non-clinical admin tasks',
    trustCheckDefaults: { isClinicalOrEmergency: true },
  },
  healthguard: {
    moduleKey: 'healthguard',
    label: 'HealthGuard SOS',
    workflowSlug: 'health-appointments-care-journey',
    defaultSummary: 'Review emergency contact readiness and alert contacts',
    trustCheckDefaults: { isClinicalOrEmergency: true },
  },
  helpdesk: {
    moduleKey: 'helpdesk',
    label: 'Helpdesk Tickets',
    workflowSlug: 'ticket-triage',
    defaultSummary: 'Classify helpdesk complaints and assign SLA owners',
  },
  'home-services': {
    moduleKey: 'home-services',
    label: 'Home Services',
    workflowSlug: 'service-bookings',
    defaultSummary: 'Coordinate technician visits and completion OTPs',
  },
  household: {
    moduleKey: 'household',
    label: 'Household & Family',
    workflowSlug: 'community-bylaws-info-guide',
    defaultSummary: 'Manage family members, vehicles, and daily help passes',
  },
  hrm: {
    moduleKey: 'hrm',
    label: 'HR & Payroll',
    workflowSlug: 'worker-leaves',
    defaultSummary: 'Review shift rosters, leave requests, and payroll draft',
    trustCheckDefaults: { financialImpactInr: 25000 },
  },
  insurance: {
    moduleKey: 'insurance',
    label: 'Community Insurance',
    workflowSlug: 'insurance-claims-triage',
    defaultSummary: 'Check policy coverage documents and claim checklists',
  },
  intelligence: {
    moduleKey: 'intelligence',
    label: 'Health Intelligence',
    workflowSlug: 'health-dashboard',
    defaultSummary: 'Review de-identified wellness trends and consent grants',
    trustCheckDefaults: { isClinicalOrEmergency: true },
  },
  'intercom-matrix': {
    moduleKey: 'intercom-matrix',
    label: 'Intercom Matrix',
    workflowSlug: 'intercom-routing-check',
    defaultSummary: 'Verify tower-to-gate intercom directory extensions',
  },
  interiors: {
    moduleKey: 'interiors',
    label: 'Home Interiors',
    workflowSlug: 'service-bookings',
    defaultSummary: 'Track interior vendor work permits and milestones',
    trustCheckDefaults: { financialImpactInr: 25000 },
  },
  inventory: {
    moduleKey: 'inventory',
    label: 'Store Inventory',
    workflowSlug: 'vendor-pos-ops',
    defaultSummary: 'Audit low-stock alerts and warehouse reorder points',
  },
  iot: {
    moduleKey: 'iot',
    label: 'IoT & Boom Barriers',
    workflowSlug: 'iot-access-hardware-health',
    defaultSummary: 'Inspect gate controller health (advisory only)',
  },
  jewellery: {
    moduleKey: 'jewellery',
    label: 'Jewellery Vault',
    workflowSlug: 'marketplace-listing-screener',
    defaultSummary: 'Check verified jewellery showcase & inquiry tickets',
  },
  jobs: {
    moduleKey: 'jobs',
    label: 'Staff Job Board',
    workflowSlug: 'worker-schedule',
    defaultSummary: 'Match verified staff applicants to open community shifts',
  },
  'kitty-party': {
    moduleKey: 'kitty-party',
    label: 'Kitty & Social Groups',
    workflowSlug: 'event-rsvp-check',
    defaultSummary: 'Plan group meetups and pool host reminders',
  },
  loans: {
    moduleKey: 'loans',
    label: 'Member Loans',
    workflowSlug: 'finance-ops',
    defaultSummary: 'Review loan EMIs and eligibility checklists',
    trustCheckDefaults: { financialImpactInr: 50000 },
  },
  'lobby-display': {
    moduleKey: 'lobby-display',
    label: 'Lobby Display Feed',
    workflowSlug: 'notice-statutory-formatter',
    defaultSummary: 'Preview notices scheduled for tower lobby screens',
    trustCheckDefaults: { broadcastsToCommunity: true },
  },
  maintenance: {
    moduleKey: 'maintenance',
    label: 'Facility Maintenance',
    workflowSlug: 'maintenance-schedule',
    defaultSummary: 'Prioritize preventive maintenance and pump/DG logs',
  },
  marketplace: {
    moduleKey: 'marketplace',
    label: 'Marketplace',
    workflowSlug: 'marketplace-listing-screener',
    defaultSummary: 'Screen buy/sell listings for policy and safety rules',
  },
  meter: {
    moduleKey: 'meter',
    label: 'Utility Meters',
    workflowSlug: 'utility-meter-anomaly',
    defaultSummary: 'Flag unusual water, gas, or prepaid power readings',
  },
  mkit: {
    moduleKey: 'mkit',
    label: 'Mana Kit Services',
    workflowSlug: 'service-bookings',
    defaultSummary: 'Bundle move-in services and onboard essentials',
  },
  mobility: {
    moduleKey: 'mobility',
    label: 'EV & Mobility',
    workflowSlug: 'mobility-ev-charging',
    defaultSummary: 'Check EV charger bays and shuttle schedules',
  },
  movies: {
    moduleKey: 'movies',
    label: 'Community Screening',
    workflowSlug: 'event-rsvp-check',
    defaultSummary: 'Coordinate amphitheatre movie nights and seating',
  },
  'mutual-funds': {
    moduleKey: 'mutual-funds',
    label: 'Mutual Funds',
    workflowSlug: 'finance-ops',
    defaultSummary: 'Summarize SIP statements and goal tracking notes',
  },
  nod: {
    moduleKey: 'nod',
    label: 'Nod Control Center',
    workflowSlug: 'mobile-ai-assistant',
    defaultSummary: 'Inspect Nod workflows, status, and Trust Check queue',
  },
  notices: {
    moduleKey: 'notices',
    label: 'Official Notices',
    workflowSlug: 'notice-statutory-formatter',
    defaultSummary: 'Format official notices with RWA notice-period rules',
    trustCheckDefaults: { broadcastsToCommunity: true },
  },
  notifications: {
    moduleKey: 'notifications',
    label: 'Notifications Inbox',
    workflowSlug: 'admin-announcement-optimize',
    defaultSummary: 'Group and prioritize unread push alerts',
  },
  offers: {
    moduleKey: 'offers',
    label: 'Neighbourhood Offers',
    workflowSlug: 'group-buying-deal-audit',
    defaultSummary: 'Verify local merchant coupons and expiry windows',
  },
  onboarding: {
    moduleKey: 'onboarding',
    label: 'Resident Onboarding',
    workflowSlug: 'cpos-tenant-kyc-compliance-screener',
    defaultSummary: 'Verify move-in KYC docs and welcome checklist',
    trustCheckDefaults: { mutatesLegalOrKyc: true },
  },
  ops: {
    moduleKey: 'ops',
    label: 'Field Operations',
    workflowSlug: 'delivery-gate-verify',
    defaultSummary: 'Monitor daily field dispatches and SLAs',
  },
  orders: {
    moduleKey: 'orders',
    label: 'Order Fulfillment',
    workflowSlug: 'fresh-order-ops',
    defaultSummary: 'Track packing queues, rider pickup, and exceptions',
  },
  parking: {
    moduleKey: 'parking',
    label: 'ANPR & Parking',
    workflowSlug: 'safety-anpr-parking-enforcer',
    defaultSummary: 'Check visitor parking slots and ANPR sticker alerts',
  },
  payments: {
    moduleKey: 'payments',
    label: 'Payments & Dues',
    workflowSlug: 'receipt-parse',
    defaultSummary: 'Review payment receipts and failed settlement retries',
    trustCheckDefaults: { financialImpactInr: 10000 },
  },
  'personal-finance': {
    moduleKey: 'personal-finance',
    label: 'Personal Finance',
    workflowSlug: 'finance-ops',
    defaultSummary: 'Categorize household expenses and monthly budgets',
  },
  pets: {
    moduleKey: 'pets',
    label: 'Pet Registry',
    workflowSlug: 'pet-compliance',
    defaultSummary: 'Track vaccination records and pet zone advisories',
  },
  platform: {
    moduleKey: 'platform',
    label: 'Platform Control',
    workflowSlug: 'admin-platform-ops-analyzer',
    defaultSummary: 'Analyze multi-tenant health, errors, and migrations',
    trustCheckDefaults: { isDestructive: true },
  },
  polls: {
    moduleKey: 'polls',
    label: 'Community Polls',
    workflowSlug: 'community-feed-moderator',
    defaultSummary: 'Summarize poll participation and resident feedback',
    trustCheckDefaults: { broadcastsToCommunity: true },
  },
  pos: {
    moduleKey: 'pos',
    label: 'Point of Sale',
    workflowSlug: 'vendor-pos-ops',
    defaultSummary: 'Assist cashier counter billing and day-close reconciliation',
    trustCheckDefaults: { financialImpactInr: 10000 },
  },
  privacy: {
    moduleKey: 'privacy',
    label: 'Privacy & DPDP',
    workflowSlug: 'privacy-consent-audit',
    defaultSummary: 'Audit consent logs and DPDP data-deletion requests',
    trustCheckDefaults: { mutatesLegalOrKyc: true },
  },
  procurement: {
    moduleKey: 'procurement',
    label: 'Procurement & POs',
    workflowSlug: 'procurement-po-review',
    defaultSummary: 'Compare vendor quotes and draft PO approvals',
    trustCheckDefaults: { financialImpactInr: 25000 },
  },
  profile: {
    moduleKey: 'profile',
    label: 'Member Profile',
    workflowSlug: 'auth-audit',
    defaultSummary: 'Verify KYC documents and emergency contacts',
  },
  projects: {
    moduleKey: 'projects',
    label: 'Society Projects',
    workflowSlug: 'maintenance-schedule',
    defaultSummary: 'Track capital improvement milestones and contractor SNAGs',
  },
  recharge: {
    moduleKey: 'recharge',
    label: 'Prepaid Recharge',
    workflowSlug: 'bill-pay-helper',
    defaultSummary: 'Check prepaid electricity/gas balance thresholds',
  },
  recovery: {
    moduleKey: 'recovery',
    label: 'Dues Recovery',
    workflowSlug: 'finance-ops',
    defaultSummary: 'Prepare polite overdue maintenance reminders',
    trustCheckDefaults: { financialImpactInr: 25000 },
  },
  rides: {
    moduleKey: 'rides',
    label: 'Rides & Shuttles',
    workflowSlug: 'commute-ride-helper',
    defaultSummary: 'Coordinate society shuttle pickups and route status',
  },
  safety: {
    moduleKey: 'safety',
    label: 'Safety & Patrol',
    workflowSlug: 'safety-patrol-audit',
    defaultSummary: 'Review guard patrol checkpoints and incident logs',
  },
  'scan-and-pay': {
    moduleKey: 'scan-and-pay',
    label: 'Scan & Pay QR',
    workflowSlug: 'receipt-parse',
    defaultSummary: 'Verify merchant QR receipts before reconciliation',
  },
  'school-bus': {
    moduleKey: 'school-bus',
    label: 'School Bus Tracking',
    workflowSlug: 'school-bus-delay-notifier',
    defaultSummary: 'Check guardian notifications and bus stop ETAs',
  },
  security: {
    moduleKey: 'security',
    label: 'Security Desk',
    workflowSlug: 'safety-visitor-screening-auditor',
    defaultSummary: 'Screen pre-approvals, blacklist hits, and night patrol alerts',
  },
  'send-money': {
    moduleKey: 'send-money',
    label: 'Send Money',
    workflowSlug: 'finance-ops',
    defaultSummary: 'Pre-validate beneficiary transfers (requires Trust Check)',
    trustCheckDefaults: { financialImpactInr: 25000 },
  },
  services: {
    moduleKey: 'services',
    label: 'Service Requests',
    workflowSlug: 'service-bookings',
    defaultSummary: 'Match service requests to verified providers',
  },
  settings: {
    moduleKey: 'settings',
    label: 'App Settings',
    workflowSlug: 'auth-audit',
    defaultSummary: 'Inspect notification, privacy, and workspace settings',
  },
  social: {
    moduleKey: 'social',
    label: 'Social Wall',
    workflowSlug: 'community-feed-moderator',
    defaultSummary: 'Assist with captions and neighbourhood policy checks',
  },
  'social-hub': {
    moduleKey: 'social-hub',
    label: 'Social Clubs Hub',
    workflowSlug: 'event-rsvp-check',
    defaultSummary: 'Coordinate club announcements and meetup schedules',
  },
  'split-bill': {
    moduleKey: 'split-bill',
    label: 'Split Bill',
    workflowSlug: 'finance-ops',
    defaultSummary: 'Calculate shared household or flatmate settlements',
  },
  sports: {
    moduleKey: 'sports',
    label: 'Sports & Tournaments',
    workflowSlug: 'sports-fixture-scheduler',
    defaultSummary: 'Review tournament fixtures, scores, and court slots',
  },
  'sports-admin': {
    moduleKey: 'sports-admin',
    label: 'Sports Admin',
    workflowSlug: 'sports-registration-screener',
    defaultSummary: 'Approve player registrations, academies, and referees',
  },
  'sports-ops': {
    moduleKey: 'sports-ops',
    label: 'Sports Operations',
    workflowSlug: 'sports-match-recap',
    defaultSummary: 'Publish live match summaries and court maintenance',
  },
  staff: {
    moduleKey: 'staff',
    label: 'Staff Shift & Gate',
    workflowSlug: 'worker-schedule',
    defaultSummary: 'Review security & housekeeping shift handovers',
  },
  sync: {
    moduleKey: 'sync',
    label: 'Offline Sync Queue',
    workflowSlug: 'offline-sync-audit',
    defaultSummary: 'Inspect queued offline mutations awaiting connectivity',
  },
  tabs: {
    moduleKey: 'tabs',
    label: 'Home Tabs Hub',
    workflowSlug: 'mobile-ai-assistant',
    defaultSummary: 'Summarize prioritized items across your home tabs',
  },
  trips: {
    moduleKey: 'trips',
    label: 'Field & Route Trips',
    workflowSlug: 'delivery-gate-verify',
    defaultSummary: 'Monitor active runner trips and POD completion',
  },
  'upi-history': {
    moduleKey: 'upi-history',
    label: 'UPI Transactions',
    workflowSlug: 'receipt-parse',
    defaultSummary: 'Reconcile UPI settlement references and dispute IDs',
  },
  'vehicle-care': {
    moduleKey: 'vehicle-care',
    label: 'Vehicle Care',
    workflowSlug: 'vehicle-care-reminders',
    defaultSummary: 'Track vehicle washing slots, servicing, and FASTag alerts',
  },
  vendor: {
    moduleKey: 'vendor',
    label: 'Vendor Store',
    workflowSlug: 'marketplace-listing-screener',
    defaultSummary: 'Review vendor catalog compliance and storefront SLA',
  },
  'vendor-finance': {
    moduleKey: 'vendor-finance',
    label: 'Vendor Payouts & GST',
    workflowSlug: 'receipt-parse',
    defaultSummary: 'Reconcile vendor payouts, commissions, and GST summaries',
    trustCheckDefaults: { financialImpactInr: 25000 },
  },
  visitors: {
    moduleKey: 'visitors',
    label: 'Visitor Management',
    workflowSlug: 'safety-visitor-screening-auditor',
    defaultSummary: 'Verify visitor passes, OTP entries, and overstay alerts',
  },
  vouchers: {
    moduleKey: 'vouchers',
    label: 'Rewards & Vouchers',
    workflowSlug: 'group-buying-deal-audit',
    defaultSummary: 'Track community reward redemptions and promo rules',
  },
  wallet: {
    moduleKey: 'wallet',
    label: 'Mana Wallet',
    workflowSlug: 'finance-ops',
    defaultSummary: 'Review wallet passbook, refunds, and top-up receipts',
    trustCheckDefaults: { financialImpactInr: 10000 },
  },
  wellness: {
    moduleKey: 'wellness',
    label: 'Personal Wellness',
    workflowSlug: 'health-appointments-care-journey',
    defaultSummary: 'Summarize personal fitness goals and preventive checkups',
  },
  'wellness-basket': {
    moduleKey: 'wellness-basket',
    label: 'Wellness Basket',
    workflowSlug: 'fresh-order-ops',
    defaultSummary: 'Manage organic wellness subscriptions and deliveries',
  },
};

const APP_MODULE_HIGHLIGHTS: Record<MobileNodAppId, readonly string[]> = {
  community: ['visitors', 'helpdesk', 'finance', 'notices', 'facilities', 'fresh', 'marketplace', 'emergency'],
  gate: ['guard', 'visitors', 'delivery', 'child-security', 'parking', 'iot', 'intercom-matrix', 'emergency'],
  partner: ['commerce', 'orders', 'inventory', 'pos', 'vendor', 'vendor-finance', 'fresh', 'procurement'],
  field: ['delivery', 'trips', 'ops', 'services', 'home-services', 'school-bus', 'bus-crew', 'sync'],
  sports: ['sports', 'sports-admin', 'sports-ops', 'auction', 'academy', 'facilities', 'events', 'analytics'],
  education: ['education', 'academy', 'school-bus', 'bus-crew', 'attendance' in MOBILE_MODULE_CATALOG ? 'attendance' : 'calendar', 'notices', 'events', 'child-security'],
  healthpro: ['healthcare', 'health', 'healthguard', 'intelligence', 'emergency', 'wellness', 'wellness-basket', 'insurance'],
  manage: ['admin', 'cpos', 'governance', 'finance', 'notices', 'helpdesk', 'procurement', 'hrm'],
  workforce: ['hrm', 'staff', 'jobs', 'daily-help', 'maintenance', 'amc', 'helpdesk', 'ops'],
  platform: ['platform', 'admin', 'forensics', 'audit' in MOBILE_MODULE_CATALOG ? 'audit' : 'access', 'privacy', 'analytics', 'automation', 'sync'],
};

export function resolveMobileModuleContext(
  appId: MobileNodAppId,
  moduleKey?: string | null,
): MobileNodModuleSpec {
  const normalized = (moduleKey || '').trim().toLowerCase().replace(/^\/+/, '').split('/')[0];
  if (normalized && MOBILE_MODULE_CATALOG[normalized]) {
    return MOBILE_MODULE_CATALOG[normalized];
  }
  const highlighted = APP_MODULE_HIGHLIGHTS[appId];
  const fallbackKey = highlighted?.[0] ?? 'nod';
  return MOBILE_MODULE_CATALOG[fallbackKey] ?? MOBILE_MODULE_CATALOG.nod;
}

export function listMobileModulesForApp(appId: MobileNodAppId): MobileNodModuleSpec[] {
  const preferred = APP_MODULE_HIGHLIGHTS[appId] ?? ['nod'];
  const seen = new Set<string>();
  const out: MobileNodModuleSpec[] = [];
  for (const key of preferred) {
    const spec = MOBILE_MODULE_CATALOG[key];
    if (spec && !seen.has(spec.moduleKey)) {
      seen.add(spec.moduleKey);
      out.push(spec);
    }
  }
  for (const spec of Object.values(MOBILE_MODULE_CATALOG)) {
    if (!seen.has(spec.moduleKey)) {
      seen.add(spec.moduleKey);
      out.push(spec);
    }
  }
  return out;
}
