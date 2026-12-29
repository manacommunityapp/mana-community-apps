// ── Auth ───────────────────────────────────────────────────────
export interface LoginRequest {
  identifier: string;
  password: string;
  loginRole?: string;
}

export interface LoginResponse {
  userId: string;
  message: string;
  token: string;
  refreshToken: string;
  fullName: string;
  email: string;
  role: string;
  roles?: string[];
  permissions?: string[];
  communityId: number;
  towerId?: number;
  flatId?: number;
  tower?: string;
  block?: string;
  flatNo?: string;
  dateOfBirth?: string;
  enabledModules?: string[];
  occupancyStatus?: string;
  userType?: string;
  residentType?: string;
}

export interface RegisterRequest {
  fullName?: string;
  name?: string;
  email: string;
  phone?: string;
  mobile?: string;
  password: string;
  inviteCode?: string;
  communityCode?: string;
  communityId?: number;
  dateOfBirth?: string;
  gender?: string;
  flatNo?: string;
  flatNumber?: string;
  block?: string;
  tower?: string;
  consentToPrivacyNotice?: boolean;
  consentNoticeVersion?: string;
  userType?: string;
  occupancyStatus?: string;
  residentType?: string;
  aadharNumber?: string;
  emailOtpCode?: string;
}

// ── User / Profile ─────────────────────────────────────────────
export interface UserProfileResponse {
  id: number;
  fullName?: string;
  name: string;
  email: string;
  phone?: string;
  mobile?: string;
  flatNo?: string;
  flatNumber?: string;
  block?: string;
  tower?: string;
  profession?: string;
  bio?: string;
  profilePicUrl?: string;
  profilePhoto?: string;
  role: string;
  roles?: string[];
  kycStatus?: 'PENDING' | 'VERIFIED' | 'REJECTED' | string;
  gender?: string;
  dateOfBirth?: string;
  residentType?: string;
  occupancyStatus?: string;
  userType?: string;
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
  isActive?: boolean;
  verifiedAt?: string;
  createdAt: string;
  firstName?: string;
  lastName?: string;
  communityId?: number;
  communityName?: string;
  towerId?: number;
  flatId?: number;
  community?: string | { id: number; name: string };
  enabledModules?: string[];
  permissions?: string[];
  roleChangedAt?: string | null;
  vendorId?: string | number | null;
}

// ── Community ──────────────────────────────────────────────────
export interface CommunityDto {
  id: number;
  name: string;
  type: string;
  address: string;
  city: string;
  state: string;
  memberCount: number;
  inviteCode: string;
}

export type PostType =
  | 'post'
  | 'announcement'
  | 'poll'
  | 'event'
  | 'job'
  | 'marketplace'
  | 'lost_found'
  | 'question'
  | 'maintenance'
  | 'discussion'
  | 'classified'
  | 'emergency'
  | string;

export interface PostDto {
  id: number;
  authorId: number;
  authorName: string;
  authorPhoto?: string;
  authorProfilePic?: string;
  authorFlat?: string;
  authorRole?: string;
  communityId: number;
  content: string;
  title?: string;
  type: PostType;
  postType?: string;
  imageUrl?: string;
  mediaUrls?: string[];
  likeCount: number;
  likesCount?: number;
  commentCount: number;
  commentsCount?: number;
  sharesCount?: number;
  bookmarksCount?: number;
  liked: boolean;
  bookmarked?: boolean;
  official?: boolean;
  pinned?: boolean;
  linkUrl?: string;
  linkTitle?: string;
  linkDescription?: string;
  linkImage?: string;
  hashtags?: string;
  mentions?: string;
  price?: number;
  location?: string;
  eventDate?: string;
  eventVenue?: string;
  createdAt: string;
  poll?: PollDto;
}

export interface PollDto {
  options:            PollOptionDto[];
  votedOptionId?:     number;          // single-vote compat
  votedOptionIds?:    number[];        // multi-vote
  totalVotes:         number;
  deadline?:          string;          // ISO – null means no deadline
  isActive:           boolean;
  allowMultipleVotes: boolean;
  isAnonymous:        boolean;
}

export interface PollOptionDto {
  id:        number;
  text:      string;
  voteCount: number;
}

export interface CreatePollRequest {
  question:           string;
  options:            string[];   // 2–6 texts
  deadline?:          string;     // ISO datetime
  allowMultipleVotes: boolean;
  isAnonymous:        boolean;
}

export interface CommentDto {
  id: number;
  postId: number;
  authorId: number;
  authorName: string;
  authorPhoto?: string;
  content: string;
  createdAt: string;
}

export interface CreatePostRequest {
  content: string;
  title?: string;
  type?: PostType | string;
  imageUrl?: string;
  mediaUrls?: string[];
  visibility?: 'COMMUNITY' | 'GROUP' | 'PRIVATE' | string;
  hashtags?: string;
  price?: number;
  location?: string;
  linkUrl?: string;
  linkTitle?: string;
  pollQuestion?: string;
  pollOptions?: string;
  pollEndDate?: string;
  pollAnonymous?: boolean;
}

// ── Events ─────────────────────────────────────────────────────
export type EventType = 'COMMUNITY' | 'SOCIAL' | 'SPORTS' | 'CULTURAL' | 'RELIGIOUS' | 'MEETING' | 'WORKSHOP' | 'OTHER';
export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'COMPLETED';
export type EventPriceType = 'FREE' | 'PAID' | 'DONATION';
export type EventLocationType = 'PHYSICAL' | 'ONLINE' | 'HYBRID';

export interface EventDto {
  id: number;
  title: string;
  description: string;
  type: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  locationType: string;
  location: string;
  priceType: string;
  price: number | null;
  capacity: number | null;
  maxAttendees: number | null;
  imageUrl: string | null;
  organizerName: string;
  organizerContact: string | null;
  venue: string;
  city: string | null;
  category: string;
  status: string;
  notes: string | null;
  registrationDeadline: string | null;
  registrationCount: number;
  isRegistered: boolean;
  createdById: number;
  createdByName: string;
  communityId: number;
  attendees: number;
  createdAt: string;
  // Legacy compatibility
  startAt?: string;
  endAt?: string;
  rsvpCount?: number;
  rsvped?: boolean;
}

export interface CreateEventRequest {
  title: string;
  description?: string;
  type?: string;
  startDate: string;
  endDate?: string;
  startTime: string;
  endTime?: string;
  locationType?: string;
  location?: string;
  priceType?: string;
  price?: number;
  capacity?: number;
  imageUrl?: string;
  organizerName?: string;
  organizerContact?: string;
  venue?: string;
  city?: string;
  category?: string;
  status?: string;
  notes?: string;
  maxAttendees?: number;
  registrationDeadline?: string;
}

export interface EventRegistrationDto {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  eventId: number;
  status: string;
  checkedIn: boolean;
  registeredAt: string;
}

export interface ChatContactDto {
  id: number;
  name: string;
  role?: string;
  avatarInitials?: string;
  isOnline?: boolean;
  online?: boolean;
  lastSeenAt?: string | null;
  isVerified?: boolean;
}

export interface ChatPresenceDto {
  userId: number;
  isOnline: boolean;
  lastSeenAt?: string | null;
}

export interface ChatConversationEventDto {
  conversationId: number;
  lastMessage?: string;
  lastMessageAt?: string;
  senderId?: number;
}

export interface ConversationDto {
  id: number;
  type: 'DIRECT' | 'GROUP';
  name?: string;
  title?: string;
  isGroup?: boolean;
  lastMessage?: string;
  lastMessageTime?: string;
  lastMessageAt?: string;
  unreadCount: number;
  unread?: number;
  participants: ChatParticipantDto[];
  contact?: ChatContactDto;
}

export interface ChatParticipantDto {
  userId: number;
  name: string;
  photo?: string;
  online?: boolean;
  isOnline?: boolean;
  lastSeenAt?: string | null;
}

export interface ChatAttachmentDto {
  id: number;
  fileUrl: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface ChatMessageDto {
  id: number;
  conversationId: number;
  senderId: number;
  senderName: string;
  senderPhoto?: string;
  content: string;
  type: 'text' | 'image' | 'file' | 'system';
  createdAt: string;
  readAt?: string;
  attachments?: ChatAttachmentDto[];
}

// ── Notifications ──────────────────────────────────────────────
export interface NotificationDto {
  id: number;
  type: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  /** The web address the notice is about. */
  actionUrl?: string | null;
}

// ── Paginated Response ─────────────────────────────────────────
export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  page: number;
  number?: number;
  size: number;
}

// ── API Error ──────────────────────────────────────────────────
export interface ApiError {
  status: number;
  message: string;
  timestamp: string;
}

// ── Auction ────────────────────────────────────────────────────
export type AuctionStatus = 'UPCOMING' | 'LIVE' | 'ENDING_SOON' | 'ENDED' | 'CANCELLED';

export interface AuctionDto {
  id:               number;
  title:            string;
  description:      string;
  imageUrls:        string[];
  communityId:      number;
  sellerId:         number;
  sellerName:       string;
  sellerFlat?:      string;
  startTime:        string;
  endTime:          string;
  startingPrice:    number;
  reservePrice?:    number;
  reserveMet:       boolean;
  currentBid:       number;
  currentBidder?:   string;
  currentBidderId?: number;
  bidCount:         number;
  status:           AuctionStatus;
  category:         string;
  condition:        string;
  winnerId?:        number;
  winnerName?:      string;
  finalPrice?:      number;
  createdAt:        string;
}

export interface BidDto {
  id:          number;
  auctionId:   number;
  bidderId:    number;
  bidderName:  string;
  bidderFlat?: string;
  amount:      number;
  isWinning:   boolean;
  createdAt:   string;
}

// ── Real-time auction events (from STOMP) ──────────────────────
export type AuctionEventType =
  | 'BID_PLACED'
  | 'AUCTION_EXTENDED'
  | 'AUCTION_ENDED'
  | 'AUCTION_STARTED'
  | 'RESERVE_MET'
  | 'OUTBID';

export interface AuctionEvent {
  type:          AuctionEventType;
  auctionId:     number;
  // BID_PLACED / OUTBID
  bidderId?:     number;
  bidderName?:   string;
  bidderFlat?:   string;
  amount?:       number;
  timestamp?:    string;
  // AUCTION_EXTENDED
  newEndTime?:   string;
  // AUCTION_ENDED
  winnerId?:     number;
  winnerName?:   string;
  finalAmount?:  number;
}

export interface PlaceBidRequest {
  amount: number;
}

/** Acknowledgment sent by the server to /user/queue/auction/bid-result after processing a STOMP bid. */
export interface BidAckMessage {
  /** Server-confirmed outcome of the bid. */
  status:    'ACCEPTED' | 'REJECTED' | 'OUTBID';
  /** Database ID of the persisted bid — present only on ACCEPTED. */
  bidId?:    number;
  /** The auction item this ack relates to. */
  auctionId: number;
  /** The amount that was submitted. */
  amount?:   number;
  /** Human-readable rejection reason — present on REJECTED / OUTBID. */
  reason?:   string;
}

// ── Marketplace (append to existing) ──────────────────────────
export type MarketplaceCategory =
  | 'ALL' | 'FURNITURE' | 'ELECTRONICS' | 'CLOTHING' | 'BOOKS'
  | 'SPORTS' | 'KITCHEN' | 'GARDEN' | 'SERVICES' | 'FREE' | 'OTHER';

export type ListingCondition = 'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR' | 'POOR';
export type ListingStatus    = 'ACTIVE' | 'SOLD' | 'EXPIRED' | 'DRAFT';

export interface MarketplaceListingDto {
  id:           number;
  sellerId:     number;
  sellerName:   string;
  sellerFlat?:  string;
  sellerPhoto?: string;
  title:        string;
  description:  string;
  price:        number;             // 0 = free
  isFree:       boolean;
  isNegotiable: boolean;
  category:     MarketplaceCategory;
  condition:    ListingCondition;
  status:       ListingStatus;
  imageUrls:    string[];
  viewCount:    number;
  savedCount:   number;
  isSaved:      boolean;
  communityId:  number;
  createdAt:    string;
  updatedAt:    string;
  soldAt?:      string;
}

export interface CreateListingRequest {
  title:        string;
  description:  string;
  price:        number;
  isFree:       boolean;
  isNegotiable: boolean;
  category:     MarketplaceCategory;
  condition:    ListingCondition;
  imageUrls:    string[];
}

export interface MarketplaceFilters {
  category?:    MarketplaceCategory;
  search?:      string;
  minPrice?:    number;
  maxPrice?:    number;
  condition?:   ListingCondition;
  freeOnly?:    boolean;
}

export interface MarketplaceOfferDto {
  id: number;
  listingId: number;
  listingTitle: string;
  originalPrice: number;
  offerPrice: number;
  buyer: { id: number; fullName: string; verified?: boolean };
  sellerId: number;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'COUNTERED';
  counterPrice?: number;
  note?: string;
  createdAt: string;
}

export interface SendOfferRequest {
  listingId: number;
  offerPrice: number;
  note?: string;
}

export interface MarketplaceOrderDto {
  id: number;
  orderNumber: string;
  buyer: { id: number; fullName: string };
  seller: { id: number; fullName: string; verified?: boolean };
  status: 'PENDING' | 'CONFIRMED' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED';
  totalAmount: number;
  notes?: string;
  deliveryAddress: string;
  deliveryMethod?: string;
  paymentMode?: string;
  paymentStatus?: 'PAID' | 'PENDING' | 'REFUNDED';
  pickupOtp?: string; // 4-digit security handover OTP
  items: {
    id: number;
    listingId: number;
    listingTitle: string;
    quantity: number;
    unitPrice: number;
    imageUrl?: string | null;
  }[];
  createdAt: string;
  updatedAt: string;
}

// ── Admin (append to existing Admin types) ─────────────────────
export interface AdminStatsDto {
  totalMembers:     number;
  pendingApprovals: number;
  activeMembers:    number;
  suspendedMembers: number;
  postsToday:       number;
  totalPosts:       number;
  eventsThisWeek:   number;
  pendingReports:   number;
  newMembersThisMonth: number;
}

export interface AdminMemberDto {
  id:          number;
  name:        string;
  email:       string;
  mobile?:     string;
  flatNumber?: string;
  tower?:      string;
  role:        string;
  status:      'ACTIVE' | 'PENDING' | 'SUSPENDED';
  joinedAt:    string;
  verifiedAt?: string;
  lastActiveAt?: string;
}

export interface ReportDto {
  id:             number;
  reporterId:     number;
  reporterName:   string;
  targetType:     'POST' | 'COMMENT' | 'USER';
  targetId:       number;
  targetContent?: string;
  targetAuthor?:  string;
  reason:         string;
  status:         'PENDING' | 'RESOLVED' | 'DISMISSED';
  createdAt:      string;
}

export interface AnnouncementDto {
  id:        number;
  title:     string;
  content:   string;
  priority:  'NORMAL' | 'URGENT';
  pinned:    boolean;
  authorId:  number;
  authorName: string;
  createdAt: string;
  expiresAt?: string;
}

export interface CreateAnnouncementRequest {
  title:     string;
  content:   string;
  priority:  'NORMAL' | 'URGENT';
  pinned?:   boolean;
  expiresAt?: string;
}

export interface CommunitySettingsDto {
  id:           number;
  name:         string;
  description?: string;
  address:      string;
  city:         string;
  state:        string;
  inviteCode:   string;
  maxMembers:   number;
  features: {
    marketplace: boolean;
    sports:      boolean;
    auction:     boolean;
    jobs:        boolean;
    polls:       boolean;
    commute:     boolean;
    communityHighlight?: boolean;
    highlightBanner?: boolean;
    [key: string]: boolean | undefined;
  };
  showHighlight?: boolean;
  showCommunityHighlight?: boolean;
}

// ── Sports ─────────────────────────────────────────────────────
export type SportType =
  | 'CRICKET' | 'FOOTBALL' | 'BADMINTON' | 'TABLE_TENNIS'
  | 'BASKETBALL' | 'VOLLEYBALL' | 'CHESS' | 'CARROM'
  | 'TENNIS' | 'PICKLEBALL' | 'SWIMMING' | 'ATHLETICS' | 'SQUASH' | 'OTHER';

export type TournamentFormat  = 'KNOCKOUT' | 'ROUND_ROBIN' | 'LEAGUE' | 'SWISS';
export type TournamentStatus  = 'UPCOMING' | 'REGISTRATION_OPEN' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';
export type MatchStatus       = 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED' | 'POSTPONED';

export interface TournamentDto {
  id:                     number;
  name:                   string;
  sport:                  SportType;
  description?:           string;
  format:                 TournamentFormat;
  status:                 TournamentStatus;
  startDate:              string;
  endDate:                string;
  registrationDeadline?:  string;
  maxTeams:               number;
  registeredTeamsCount:   number;
  teamSize:               number;
  organizerName:          string;
  communityId:            number;
  prizes?:                string;
  rules?:                 string;
  venue?:                 string | { name: string; area?: string; city?: string; address?: string };
  sportsEvents?:          any[];
  events?:                any[];
  eventDateStart?:        string;
  eventDateEnd?:          string;
  registrationStatus?:    string;
  myTeamRegistered:       boolean;
  createdAt:              string;
}

export interface TeamMemberDto {
  userId: number;
  name:   string;
  flat?:  string;
  role:   'CAPTAIN' | 'PLAYER' | 'SUBSTITUTE';
}

export interface TeamDto {
  id:            number;
  name:          string;
  captainId:     number;
  captainName:   string;
  tournamentId:  number;
  sport:         SportType;
  members:       TeamMemberDto[];
  status:        'PENDING' | 'APPROVED' | 'ELIMINATED' | 'WINNER' | 'RUNNER_UP';
  wins:          number;
  losses:        number;
  draws:         number;
  points:        number;
  goalsFor:      number;
  goalsAgainst:  number;
  logoEmoji:     string;
  isMyTeam:      boolean;
  isCaptain:     boolean;
}

export interface MatchDto {
  id:               number;
  tournamentId:     number;
  tournamentName:   string;
  sport:            SportType;
  homeTeamId:       number;
  homeTeamName:     string;
  homeTeamEmoji:    string;
  awayTeamId:       number;
  awayTeamName:     string;
  awayTeamEmoji:    string;
  homeScore:        number;
  awayScore:        number;
  status:           MatchStatus;
  scheduledAt:      string;
  startedAt?:       string;
  endedAt?:         string;
  venue?:           string | { name: string; area?: string; city?: string; address?: string };
  round?:           string;
  rawSportName?:    string;
  matchNumber?:     number;
  // Badminton / Table Tennis
  homeSetsWon?:     number;
  awaySetsWon?:     number;
  // Football / Basketball
  currentPeriod?:   string;
  elapsedMinutes?:  number;
  // Cricket
  homeOvers?:       string;
  homeWickets?:     number;
  awayOvers?:       string;
  awayWickets?:     number;
  winnerTeamName?:  string;
  homeScoreDisplay?: string;
  awayScoreDisplay?: string;
}

export interface MatchEventDto {
  id:          number;
  matchId:     number;
  type:        'GOAL' | 'WICKET' | 'POINT' | 'CARD' | 'SET_WON' | 'HALF_TIME' | 'FULL_TIME' | 'COMMENTARY';
  teamName?:   string;
  playerName?: string;
  description: string;
  minute?:     number;
  over?:       string;
  timestamp:   string;
}

export interface StandingDto {
  position:       number;
  teamId:         number;
  teamName:       string;
  teamEmoji:      string;
  played:         number;
  won:            number;
  drawn:          number;
  lost:           number;
  goalsFor:       number;
  goalsAgainst:   number;
  goalDifference: number;
  points:         number;
}

export interface RegisterTeamRequest {
  teamName:      string;
  tournamentId:  number;
  eventId?:      number;
  categoryId?:   number;
  memberUserIds: number[];
  logoEmoji:     string;
}

export interface LiveScoreEvent {
  type:            'SCORE_UPDATE' | 'MATCH_EVENT' | 'MATCH_STARTED' | 'MATCH_ENDED';
  matchId:         number;
  homeScore?:      number;
  awayScore?:      number;
  event?:          MatchEventDto;
  status?:         MatchStatus;
  currentPeriod?:  string;
  elapsedMinutes?: number;
  homeOvers?:      string;
  homeWickets?:    number;
  awayOvers?:      string;
  awayWickets?:    number;
  homeSetsWon?:    number;
  awaySetsWon?:    number;
}

export interface BallEventRequest {
  matchId:            number;
  inningsNumber:      number;
  batsmanId?:         number;
  nonStrikerId?:      number;
  bowlerId?:          number;
  runsScored:         number;
  isBoundary?:        boolean;
  isSix?:             boolean;
  extrasType?:        string;
  extrasRuns?:        number;
  isWicket?:          boolean;
  dismissalType?:     string;
  dismissedPlayerId?: number;
  fielderId?:         number;
  commandId?:         string;
  expectedVersion?:   number;
  fencingToken?:      number;
}

export interface GenericScoreRequest {
  matchId:        number;
  teamId?:        number;
  eventType:      string;
  periodNumber?:  number;
  pointsAwarded?: number;
  points?:        number;
  playerId?:      number;
  playerName?:    string;
  matchMinute?:   number;
  minute?:        number;
  description?:   string;
  secondaryPlayerId?: number;
  teamSide?:      'A' | 'B';
  commandId?:     string;
  expectedVersion?: number;
  fencingToken?:  number;
}

// ── Sports Community Challenges ────────────────────────────────
export type SportsChallengeStatus = 'OPEN' | 'ACCEPTED' | 'COMPLETED' | 'CANCELLED';

export interface SportsChallengeDto {
  id:              number;
  title:           string;
  sport:           SportType;
  creatorId:       number;
  creatorName:     string;
  creatorFlat?:    string;
  format:          string; // e.g. "1v1 Friendly", "2v2 Doubles", "6v6 Box"
  venue?:          string; // e.g. "Clubhouse Court 1"
  scheduledTime?:  string; // e.g. "Today 6:30 PM", "Tomorrow 7:00 AM"
  status:          SportsChallengeStatus;
  challengerName?: string;
  challengerFlat?: string;
  emoji?:          string;
  color?:          string;
  bg?:             string;
  notes?:          string;
  createdAt:       string;
}

export interface CreateSportsChallengeRequest {
  title:          string;
  sport:          SportType;
  format:         string;
  venue?:         string;
  scheduledTime?: string;
  notes?:         string;
  creatorId?:     number;
  creatorName?:   string;
  creatorFlat?:   string;
}

// ── Sports Dashboard & Event Registrations ──────────────────────
export interface DashboardStatsDto {
  yourRegistrations: number;
  liveEvents: number;
  openRegistrations: number;
  upcomingTournaments: number;
}

export interface DashboardEventCardDto {
  id: number;
  uuid: string | null;
  name: string;
  eventDateStart: string | null;
  eventDateEnd: string | null;
  sportName: string | null;
  categoryName: string | null;
  venueName: string | null;
  maxParticipants: number | null;
  registeredCount?: number | null;
  registrationStatus: string | null;
  auctionStatus: string | null;
  teamSport: boolean;
  myRegistrationId: number | null;
  myRegistrationStatus: string | null;
  categoryId?: number | null;
}

export interface DashboardTournamentCardDto {
  id: number;
  name: string;
  bannerImage: string | null;
  eventDateStart: string | null;
  eventDateEnd: string | null;
  registrationStatus: string | null;
  communityId: number | null;
  communityName: string | null;
  events: DashboardEventCardDto[];
}

export interface DashboardUpcomingEventDto {
  id: number;
  name: string;
  sportName: string | null;
  venueName: string | null;
  categoryName: string | null;
  registrationStatus: string | null;
  eventDateStart: string | null;
  startTime: string | null;
  tournamentId?: number | null;
  tournamentName?: string | null;
  familyMemberId?: number | null;
  playerName?: string | null;
  relation?: string | null;
}

export interface DashboardMyRegistrationDto {
  id: number;
  eventId: number | null;
  eventName: string | null;
  eventDateStart: string | null;
  sportName: string | null;
  categoryName: string | null;
  eventRegistrationStatus: string | null;
  status: string | null;
  matchType: string | null;
  captainNomination: boolean | null;
  captainConfirmation: boolean | null;
  familyMemberId?: number | null;
  playerName?: string | null;
  relation?: string | null;
  userId?: number | null;
  flatNumber?: string | null;
  proposedTeamName?: string | null;
  partnerUserId?: number | null;
  partnerName?: string | null;
  partnerFlatNumber?: string | null;
}

export interface SportsDashboardResponseDto {
  stats: DashboardStatsDto;
  openRegistrations: DashboardEventCardDto[];
  closedRegistrations: DashboardEventCardDto[];
  myUpcomingEvents: DashboardUpcomingEventDto[];
  myRegistrations: DashboardMyRegistrationDto[];
  openTournaments: DashboardTournamentCardDto[];
}

export interface SportsFamilyMemberRef {
  id: number;
  name: string;
  relation?: string;
  gender?: string;
  age?: number;
}

export interface SportsRegistrationResponseDto {
  id: number;
  status: string;
  matchType?: string;
  playerName?: string;
  email?: string;
  relation?: string;
  flatNumber?: string;
  age?: number;
  role?: string;
  captainNomination?: boolean;
  captainConfirmation?: boolean;
  proposedTeamName?: string;
  familyMember?: SportsFamilyMemberRef;
  partnerFamilyMember?: SportsFamilyMemberRef;
  registeredAt?: string;
}

export interface SportsEventRegistrationRequest {
  eventId: number;
  familyMemberId?: number;
  playerName: string;
  email?: string;
  flatNumber?: string;
  relation?: string;
  age?: number;
  gender?: string;
  matchType?: string;
  role?: string;
  categoryId?: number;
  partnerUserId?: number;
  partnerFamilyMemberId?: number;
}

// ── Commute / Carpool ─────────────────────────────────────────
export type CommuteRideType   = 'OFFER' | 'REQUEST';
export type CommuteRideStatus = 'ACTIVE' | 'FULL' | 'COMPLETED' | 'CANCELLED';
export type CommuteBookingStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED';

export interface CommuteRideDto {
  id:              number;
  driverId:        number;
  driverName:      string;
  driverFlat?:     string;
  driverPhoto?:    string;
  driverRating:    number;
  fromLocation:    string;
  toLocation:      string;
  fromLat?:        number;
  fromLng?:        number;
  toLat?:          number;
  toLng?:          number;
  departureTime:   string;
  rideType:        CommuteRideType;
  totalSeats:      number;
  availableSeats:  number;
  pricePerSeat?:   number;
  free:            boolean;
  vehicleType?:    string;
  vehicleNumber?:  string;
  notes?:          string;
  status:          CommuteRideStatus;
  recurring:       boolean;
  recurringDays?:  string;
  recurringTime?:  string;
  ladiesOnly:      boolean;
  distanceKm?:     number;
  bookingCount:    number;
  isMyRide:        boolean;
  hasBooked:       boolean;
  myBookingStatus?: CommuteBookingStatus;
  bookings?:       CommuteBookingDto[];
  createdAt:       string;
}

export interface CommuteBookingDto {
  id:              number;
  passengerId:     number;
  passengerName:   string;
  passengerFlat?:  string;
  passengerPhoto?: string;
  seatsBooked:     number;
  pickupNote?:     string;
  status:          CommuteBookingStatus;
  createdAt:       string;
}

export interface CreateCommuteRideRequest {
  fromLocation:    string;
  toLocation:      string;
  fromLat?:        number;
  fromLng?:        number;
  toLat?:          number;
  toLng?:          number;
  departureTime:   string;
  rideType:        CommuteRideType;
  totalSeats:      number;
  pricePerSeat?:   number;
  free:            boolean;
  vehicleType?:    string;
  vehicleNumber?:  string;
  notes?:          string;
  recurring:       boolean;
  recurringDays?:  string;
  recurringTime?:  string;
  ladiesOnly:      boolean;
}

export interface CreateCommuteBookingRequest {
  seatsBooked: number;
  pickupNote?: string;
}

export interface CommuteStatsDto {
  activeRides:    number;
  myOfferedRides: number;
  myBookedRides:  number;
}

// ── Commute Ratings ──
export interface CommuteRatingDto {
  id:          number;
  rideId:      number;
  raterId:     number;
  raterName:   string;
  ratedId:     number;
  ratedName:   string;
  score:       number;
  comment?:    string;
  createdAt:   string;
}

export interface CreateCommuteRatingRequest {
  score:      number;
  comment?:   string;
  ratedUserId?: number;
}

// ── Commute Vehicles ──
export interface CommuteVehicleDto {
  id:          number;
  vehicleType: string;
  model?:      string;
  color?:      string;
  numberPlate: string;
  isDefault:   boolean;
  createdAt:   string;
}

export interface CreateCommuteVehicleRequest {
  vehicleType: string;
  model?:      string;
  color?:      string;
  numberPlate: string;
  isDefault:   boolean;
}

// ── Commute Favourite Routes ──
export interface CommuteFavouriteRouteDto {
  id:           number;
  label:        string;
  fromLocation: string;
  toLocation:   string;
  fromLat?:     number;
  fromLng?:     number;
  toLat?:       number;
  toLng?:       number;
  createdAt:    string;
}

export interface CreateCommuteFavouriteRouteRequest {
  label:        string;
  fromLocation: string;
  toLocation:   string;
  fromLat?:     number;
  fromLng?:     number;
  toLat?:       number;
  toLng?:       number;
}

// ── Commute User Profile ──
export interface CommuteUserProfileDto {
  userId:        number;
  name:          string;
  flat?:         string;
  photo?:        string;
  averageRating: number;
  totalRatings:  number;
  ridesOffered:  number;
  ridesBooked:   number;
  kycVerified:   boolean;
}

// ── Jobs & Career ──────────────────────────────────────────────
export type JobCategory = 'TECHNOLOGY' | 'HEALTHCARE' | 'EDUCATION' | 'FINANCE' | 'HOME_SERVICES' | 'HOME_REPAIRS' | 'TUTORING' | 'OTHER' | string;
export type JobType = 'ONE_TIME' | 'RECURRING' | 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' | 'FREELANCE' | string;
export type PayType = 'HOURLY' | 'MONTHLY' | 'FIXED' | 'RANGE' | 'NEGOTIABLE' | string;

export interface JobDto {
  id: number;
  title: string;
  company?: string;
  location?: string;
  category?: string;
  status?: string;
  type?: JobType;
  jobType?: string;
  experienceLevel?: 'ENTRY' | 'MID' | 'SENIOR' | 'LEAD' | 'EXECUTIVE' | string;
  description: string;
  requirements?: string[];
  salaryRange?: string;
  payType?: string;
  payAmount?: number;
  contactEmail?: string;
  postedById?: number;
  posterId?: number;
  postedByName?: string;
  posterName?: string;
  postedByFlat?: string;
  posterFlat?: string;
  postedAt?: string;
  createdAt?: string;
  expiresAt?: string;
  applicantCount?: number;
  applicationCount?: number;
  hasApplied?: boolean;
  myApplicationStatus?: string;
}

export interface CreateJobRequest {
  title: string;
  company?: string;
  location?: string;
  category?: string;
  type?: string;
  jobType?: string;
  payType?: string;
  payAmount?: number;
  experienceLevel?: string;
  description: string;
  requirements?: string[];
  salaryRange?: string;
  contactEmail?: string;
  showFlat?: boolean;
}

export interface JobApplicationDto {
  id: number;
  jobId: number;
  jobTitle: string;
  applicantId: number;
  applicantName: string;
  applicantEmail?: string;
  applicantFlat?: string;
  resumeUrl?: string;
  coverNote?: string;
  coverMessage?: string;
  status: 'PENDING' | 'REVIEWED' | 'SHORTLISTED' | 'REJECTED' | 'ACCEPTED';
  appliedAt: string;
}

export interface ApplyJobRequest {
  jobId?: number;
  coverNote?: string;
  coverMessage?: string;
  resumeUrl?: string;
}

// ── Extended Sports Scoring & Gamification ─────────────────────
export type LeaderboardCategory = 'RUNS' | 'WICKETS' | 'GOALS' | 'MVP' | 'MOST_VALUABLE' | 'FAIR_PLAY' | 'WINS' | 'MATCHES_PLAYED' | 'TROPHIES' | 'RATING';

export interface LeaderboardEntryDto {
  rank: number;
  userId: number;
  playerName: string;
  name?: string;
  avatarUrl?: string;
  flatNumber?: string;
  flatNo?: string;
  teamName?: string;
  score: number;
  matchesPlayed: number;
  strikeRate?: number;
  economyRate?: number;
  isCurrentUser?: boolean;
  topBadge?: string;
  displayValue?: string;
}

export interface BadgeDto {
  id: string;
  name?: string;
  title: string;
  description: string;
  icon: string;
  emoji?: string;
  rarity?: 'legendary' | 'epic' | 'rare' | 'common';
  tier: 'legendary' | 'epic' | 'rare' | 'common';
  isEarned?: boolean;
  earnedAt?: string;
}

export interface SportStatDto {
  sport: string;
  matches?: number;
  matchesPlayed?: number;
  wins?: number;
  losses?: number;
  draws?: number;
  winRate?: number | string;
  mvps?: number;
  totalPoints?: number;
  tournaments?: number;
  trophies?: number;
  totalRuns?: number;
  totalWickets?: number;
  highestScore?: number;
  battingAverage?: number;
  bestBowling?: string;
  goals?: number;
  assists?: number;
}

export interface PlayerProfileDto {
  userId: number;
  name?: string;
  fullName: string;
  avatarUrl?: string;
  flatNo?: string;
  flatNumber?: string;
  communityRating?: number;
  rating?: number;
  ratingCount?: number;
  totalMatches?: number;
  totalTrophies?: number;
  sportStats?: SportStatDto[];
  stats: SportStatDto[];
  badges: BadgeDto[];
  recentMatches: any[];
}

export interface MatchPhotoDto {
  id: string | number;
  matchId: number;
  url?: string;
  imageUrl?: string;
  caption?: string;
  uploadedBy?: string;
  uploadedById?: number | string;
  uploaderName?: string;
  uploadedAt?: string;
  createdAt?: string;
  likeCount?: number;
  isLiked?: boolean;
}

export interface MatchRatingPlayerDto {
  id?: number;
  playerId?: number;
  userId: number;
  name?: string;
  playerName?: string;
  flatNo?: string;
  teamName?: string;
  rating?: number;
  reaction?: string;
}

export interface MatchRatingSummaryDto {
  matchId: number;
  totalVotes: number;
  mvpUserId?: number;
  mvpName?: string;
  canRate?: boolean;
  hasRated?: boolean;
  manOfMatch?: any;
  players?: MatchRatingPlayerDto[];
}

export interface SubmitRatingsRequest {
  matchId?: number;
  ratings?: Array<{
    playerId?: number;
    userId?: number;
    stars?: number;
    rating?: number;
    reaction?: PlayerReaction | string;
    isManOfMatch?: boolean;
  }>;
  playerRatings?: Array<{ userId: number; rating: number; reaction?: string }>;
  mvpUserId?: number;
}

export type PlayerReaction = '🔥' | '👏' | '⚡' | '🎯' | '🛡️' | 'BEST_PLAYER' | 'CLUTCH' | 'TEAM_PLAYER' | 'CONSISTENT' | 'GOOD_SPORT';

export interface BattingEntryDto {
  id?: number;
  batsmanId: number;
  batsmanName: string;
  playerName?: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isNotOut?: boolean;
  dismissal?: string;
}

export interface BowlingEntryDto {
  id?: number;
  bowlerId: number;
  bowlerName: string;
  playerName?: string;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
}

export interface InningsDto {
  inningsNumber: number;
  teamName: string;
  battingTeamName?: string;
  totalRuns: number;
  wickets?: number;
  totalWickets: number;
  overs?: string;
  totalOvers: string;
  extras?: number;
  batting: BattingEntryDto[];
  bowling: BowlingEntryDto[];
}

export interface CricketScorecardDto {
  matchId: number;
  matchTitle?: string;
  result?: string;
  manOfMatch?: { name?: string; playerName?: string; performance?: string; contribution?: string; team?: string };
  firstInnings?: InningsDto;
  secondInnings?: InningsDto;
  innings: InningsDto[];
}

// ── Onboarding & KYC ───────────────────────────────────────────
export interface CommunityPreviewDto {
  id: number;
  name: string;
  city: string;
  state: string;
  area?: string;
  unitsCount: number;
  memberCount?: number;
  bannerImage?: string;
}

export type GovtIdType = 'AADHAAR' | 'PASSPORT' | 'VOTER_ID' | 'DRIVING_LICENSE' | 'PAN';

// ── Notification Preferences ───────────────────────────────────
export type NotificationPreferenceCategory =
  | 'EMERGENCY_SOS'
  | 'GATE_ACCESS'
  | 'FINANCIAL_BILLING'
  | 'HELPDESK_TICKET'
  | 'COMMUNITY_NOTICE'
  | 'AMENITY_BOOKING'
  | 'CHAT_MESSAGE'
  | 'GENERAL';

export type NotificationPreferenceChannel = 'IN_APP' | 'PUSH' | 'EMAIL' | 'SMS' | 'WHATSAPP';

export interface NotificationPreferenceUpdateRequest {
  category: NotificationPreferenceCategory;
  channel: NotificationPreferenceChannel;
  isEnabled: boolean;
}

export interface NotificationPreferenceDto extends NotificationPreferenceUpdateRequest {
  id?: number;
}

// ── Media Presigned S3 ─────────────────────────────────────────
export type MediaModuleType =
  | 'MARKETPLACE'
  | 'SPORTS'
  | 'COMMUNITY'
  | 'FACILITY'
  | 'PROFILE'
  | 'EVENT'
  | 'NOTICES'
  | 'HELPDESK'
  | 'GENERAL'
  | 'COMPLAINT'
  | 'EDUCATION';

export type MediaTypeKind = 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'AUDIO';

export interface PresignedUploadRequest {
  module: MediaModuleType;
  moduleId: string;
  communityId: number;
  subContext?: string;
  mediaType: MediaTypeKind;
  mimeType: string;
  originalFileName: string;
  fileSize?: number;
  approvalRequired?: boolean;
  featured?: boolean;
  caption?: string;
  altText?: string;
  sortOrder?: number;
}

export interface PresignedUrlResponse {
  sessionId: string;
  presignedUploadUrl: string;
  httpMethod: string;
  s3Key: string;
  contentType: string;
  expiresAt: string;
}

export interface MediaResponse {
  id: string;
  module: MediaModuleType;
  moduleId: string;
  communityId: number;
  subContext?: string;
  mediaType: MediaTypeKind;
  fileSize: number;
  mimeType: string;
  originalFileName: string;
  caption?: string;
  altText?: string;
  featured: boolean;
  sortOrder: number;
  status: string;
  url: string;
  thumbnailUrl?: string;
  compressedUrl?: string;
  mediumUrl?: string;
  width?: number;
  height?: number;
  durationSeconds?: number;
  uploadedBy?: number;
  uploadedAt?: string;
  createdAt?: string;
}

// ── AI Chat ────────────────────────────────────────────────────
export interface AiChatRequest {
  message: string;
  conversationId?: number;
  auctionConfigId?: number;
}

export interface AiChatResponse {
  conversationId: number;
  reply: string;
  timestamp: string;
  isOfflineFallback?: boolean;
}

// ── Privacy & GDPR ─────────────────────────────────────────────
export interface UserPrivacySettingsDto {
  id?: number;
  userId?: number;
  showPhoneToNeighbours?: boolean;
  showEmailToNeighbours?: boolean;
  showFlatInDirectory?: boolean;
  showFamilyMembers?: boolean;
  showVehicleInDirectory?: boolean;
  emergencyContactRestricted?: boolean;
  allowMarketplaceContact?: boolean;
  allowEventTagging?: boolean;
  activityVisibility?: 'COMMUNITY' | 'ALL' | 'CONNECTIONS' | 'ONLY_ME' | string;
  updatedAt?: string;
}

export interface FamilyMemberExportItem {
  id: number;
  name: string;
  relation: string;
  age?: number;
  gender?: string;
  phone?: string;
  email?: string;
  bloodGroup?: string;
  gothram?: string;
}

export interface VisitorPassExportItem {
  id: number;
  passCode: string;
  visitorName: string;
  visitorPhone?: string;
  vehicleNumber?: string;
  purpose?: string;
  status: string;
  expectedAt?: string;
  checkedInAt?: string;
  checkedOutAt?: string;
}

export interface MarketplaceOrderExportItem {
  id: number;
  orderNumber: string;
  role: string;
  status: string;
  totalAmount: number;
  createdAt: string;
}

export interface UserDataExportDto {
  userId: number;
  fullName: string;
  email: string;
  phone: string;
  gender?: string;
  dateOfBirth?: string;
  flatNo?: string;
  block?: string;
  tower?: string;
  occupancyStatus?: string;
  accountCreatedAt?: string;
  privacySettings?: UserPrivacySettingsDto;
  familyMembers?: FamilyMemberExportItem[];
  visitorPasses?: VisitorPassExportItem[];
  marketplaceOrders?: MarketplaceOrderExportItem[];
}

export interface DataDeletionRequestDto {
  id: number;
  userId: number;
  communityId?: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | string;
  reason?: string;
  requestedAt: string;
  processedAt?: string;
  processedBy?: number;
  notes?: string;
}

// ── Live Streaming ──────────────────────────────────────────────
export type StreamStatus = 'OFFLINE' | 'LIVE' | 'ENDED';
export type StreamPlatform = 'YOUTUBE' | 'TWITCH' | 'CUSTOM';

export interface StreamCameraDto {
  id: number;
  label: string;
  url: string;
  embedUrl: string;
  platform: StreamPlatform;
  active: boolean;
}

export interface StreamMessageDto {
  id: number;
  authorName: string;
  text: string;
  commentary: boolean;
  postedAt: string;
}

/** A live stream belongs to either a match or a community event. */
export interface LiveStreamResponse {
  matchId?: number | null;
  eventId?: number | null;
  status: StreamStatus;
  title?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
  cameras: StreamCameraDto[];
  messages: StreamMessageDto[];
}

/** Sent to a stream's live topic: STATE has everything but the chat, MESSAGE has one chat line. */
export interface LiveStreamUpdate {
  type: 'STATE' | 'MESSAGE';
  stream: (Omit<LiveStreamResponse, 'messages'> & { messages: null }) | null;
  message: StreamMessageDto | null;
}

export interface StreamCameraRequest {
  label: string;
  url: string;
}

// ── Sports Player Auction ───────────────────────────────────────
export type SportsAuctionStatus = 'DRAFT' | 'ACTIVE' | 'REGISTRATION' | 'LIVE' | 'COMPLETED' | 'ENDED' | 'CANCELLED';

export interface SportsAuctionConfigResponse {
  id: number;
  eventId: number;
  eventName: string;
  sportName: string;
  sportId: number;
  communityId: number;
  seasonName: string;
  auctionFormat: string;
  totalTeams: number;
  totalPlayers: number;
  budgetPerTeam: number;
  basePrice: number;
  bidIncrementDefault: number;
  bidIncrementThreshold: number;
  bidIncrementAbove: number;
  bidTimerSeconds: number;
  rtmEnabled: boolean;
  unsoldRule: string;
  status: SportsAuctionStatus;
  categories: string[];
  committeeMembers: string[];
}

export interface SportsAuctionPlayerResponse {
  id: number;
  configId: number;
  userId?: number;
  playerName: string;
  category?: string;
  playerRole?: string;
  age?: number;
  basePrice?: number;
  statsJson?: string;
  queueOrder?: number;
  status: 'AVAILABLE' | 'ON_BLOCK' | 'SOLD' | 'UNSOLD' | string;
  assignedTeamId?: number;
  assignedTeamName?: string;
  soldPrice?: number;
  rtmUsed?: boolean;
  soldAt?: string;
  innings?: number;
  bestBowling?: string;
  cricHeroesId?: string;
  cricHeroesUrl?: string;
}

export interface SportsAuctionTeamResponse {
  id: number;
  configId: number;
  eventId: number;
  teamName: string;
  ownerName: string;
  ownerUserId: number;
  captainUserId?: number;
  colorHex?: string;
  totalBudget: number;
  remainingBudget: number;
  reservedBudget?: number;
  availableBudget?: number;
  spent: number;
  captainNomination?: boolean;
  captainConfirmation?: boolean;
  createdAt?: string;
}

export interface SportsAuctionBidResponse {
  id: number;
  configId: number;
  playerId: number;
  teamId: number;
  teamName: string;
  bidAmount: number;
  incrementUsed?: number;
  isRtm?: boolean;
  bidByUserId: number;
  bidAt: string;
}

export interface SportsAuctionStatsResponse {
  totalPlayers: number;
  soldPlayers: number;
  queuedPlayers?: number;
  remainingPlayers?: number;
  unsoldPlayers?: number;
  totalTeams?: number;
  totalBudget?: number;
  totalSpent?: number;
  totalAmountSpent?: number;
  totalBids?: number;
}

export interface PlayerWithBidResponse {
  player: SportsAuctionPlayerResponse;
  playerId?: number;
  playerName?: string;
  category?: string;
  playerRole?: string;
  age?: number;
  basePrice?: number;
  statsJson?: string;
  currentBid?: number;
  nextBid?: number;
  nextIncrement?: number;
  currentTeamName?: string;
  currentBidTeamName?: string;
  queueOrder?: number;
  status?: string;
  innings?: number;
  bestBowling?: string;
  cricHeroesId?: string;
  cricHeroesUrl?: string;
  verifiedAt?: string;
  bids: SportsAuctionBidResponse[];
}

// ── CricHeroes ─────────────────────────────────────────────────
export type CricHeroesFormatScope = 'ALL' | 'T20' | 'ODI' | 'TEST';

export interface SportsCricHeroesLinkRequest {
  playerId: number;
  cricHeroesUrl: string;
  formatScope?: CricHeroesFormatScope;
}

export interface CricHeroesRecentInning {
  matchDate?: string;
  opposition?: string;
  runs?: number;
  balls?: number;
  wickets?: number;
  economy?: number;
  format?: string;
}

export interface SportsCricHeroesProfileResponse {
  fullName?: string;
  avatarUrl?: string;
  battingStyle?: string;
  bowlingStyle?: string;
  primaryRole?: string;
  // Batting
  battingMatches?: number;
  battingInnings?: number;
  battingRuns?: number;
  battingHighScore?: number;
  battingAverage?: number;
  battingStrikeRate?: number;
  battingFifties?: number;
  battingHundreds?: number;
  // Bowling
  bowlingMatches?: number;
  bowlingOvers?: number;
  bowlingWickets?: number;
  bowlingEconomy?: number;
  bowlingAverage?: number;
  bowlingBest?: string;
  // Fielding
  catches?: number;
  stumpings?: number;
  runOuts?: number;
  recentForm?: CricHeroesRecentInning[];
  mvpPoints?: number;
  rating?: number;
  cricHeroesUrl?: string;
  linkedAt?: string;
  formatScope?: CricHeroesFormatScope;
}

// ── Race Results ────────────────────────────────────────────────
export interface SportsRaceResultResponse {
  id: number;
  matchId: number;
  playerId?: number;
  playerName?: string;
  teamId?: number;
  teamName?: string;
  heatNumber?: number;
  laneNumber?: number;
  finishTimeMillis?: number;
  formattedTime?: string;
  raceStatus?: string;
  overallRank?: number;
  heatRank?: number;
  personalBestMillis?: number;
  isPersonalBest?: boolean;
  splitTimes?: string[];
  notes?: string;
}

export interface RaceResultRequest {
  matchId: number;
  playerId: number;
  teamId?: number;
  heatNumber?: number;
  laneNumber?: number;
  finishTimeMillis?: number;
  formattedTime?: string;
  raceStatus: 'FINISHED' | 'DNF' | 'DNS' | 'DQ';
  splitTimes?: string[];
  notes?: string;
}

// ── Tournament Content ──────────────────────────────────────────
export interface SportsTournamentAnnouncement {
  id: number;
  title: string;
  content?: string;
  icon?: string;
  sortOrder?: number;
  createdAt?: string;
}
export interface SportsTournamentGalleryImage {
  id: number;
  title?: string;
  imageUrl: string;
  bgColor?: string;
  icon?: string;
  sortOrder?: number;
  createdAt?: string;
}
export interface SportsTournamentTimelineEntry {
  id: number;
  entryDate?: string;
  dateLabel?: string;
  title: string;
  description?: string;
  sortOrder?: number;
  createdAt?: string;
}

// ── Generic Leaderboard ─────────────────────────────────────────
export interface SportsGenericLeaderboardEntry {
  playerId: number;
  playerName?: string;
  teamId?: number;
  teamName?: string;
  category?: string;
  value: number;
  matchesPlayed?: number;
  rank: number;
}

// ── Player Rankings ─────────────────────────────────────────────
export interface SportsPlayerRankingResponse {
  id: number;
  player: { id: number; fullName?: string; email?: string; flatNo?: string; avatarUrl?: string; };
  sport?: { id: number; name: string; icon?: string; };
  communityId?: number;
  rank?: number;
  rating?: number;
  source?: string;
  season?: string;
  notes?: string;
}


