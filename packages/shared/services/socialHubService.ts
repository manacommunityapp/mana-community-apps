import api from './apiClient';

/**
 * Canonical Mana Social Hub client for mobile.
 * Mirrors the web contract (`/api/v1/social/**`). Always call getBootstrap()
 * before rendering the unified hub and fall back to legacy screens when the
 * rollout flags are off.
 */
export const SOCIAL_HUB_BASE = '/api/v1/social';

export interface SocialHubBootstrap {
  communityId: number;
  enabled: boolean;
  readEnabled: boolean;
  writeEnabled: boolean;
  canonicalBasePath: string;
  supportedCapabilities: string[];
  readableCapabilities: string[];
  writableCapabilities: string[];
  legacyFallbackAvailable: boolean;
  generatedAt: string;
}

export interface SocialHubCapability {
  capabilityCode: string;
  enabled: boolean;
  config?: Record<string, unknown> | null;
  enabledAt?: string | null;
}

export interface SocialHubCircle {
  id: number;
  communityId: number;
  name: string;
  description?: string | null;
  categoryCode?: string | null;
  privacyType?: string | null;
  approvalRequired?: boolean;
  maxMembers?: number | null;
  allowExternalMembers?: boolean;
  maxExternalMembers?: number | null;
  coverImageUrl?: string | null;
  timezone?: string | null;
  status?: string;
  createdById?: number | null;
  createdByName?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  currentUserRole?: string | null;
  isMember?: boolean;
  currentMembersCount?: number;
  externalMembersCount?: number;
  capabilities?: SocialHubCapability[];
  legacySourceSystem?: 'KITTY_CIRCLE' | 'SOCIAL_GROUP' | string | null;
  legacySourceId?: number | null;
  legacyKittyCircleId?: number | null;
  legacySocialGroupId?: number | null;
}

export interface SocialHubMember {
  memberId: number;
  userId: number;
  fullName: string;
  roleCode: string;
  status: string;
  isExternal?: boolean;
  externalSocietyName?: string | null;
  joinedAt?: string | null;
}

export interface SocialHubDashboard {
  communityId: number;
  totalMyCircles: number;
  discoverableCircles: number;
  pendingInvitations: number;
  pendingJoinRequestsForMyCircles: number;
  activeKittyCycles: number;
  generatedAt: string;
}

export interface SocialHubInvitation {
  id: number;
  circleId: number;
  circleName?: string | null;
  invitedUserId?: number | null;
  invitedEmail?: string | null;
  invitedPhone?: string | null;
  invitedByUserId?: number | null;
  status: string;
  expiresAt?: string | null;
  acceptedAt?: string | null;
  createdAt?: string | null;
}

export interface SocialHubJoinRequest {
  id: number;
  circleId: number;
  userId: number;
  fullName?: string | null;
  message?: string | null;
  status: string;
  reviewedByUserId?: number | null;
  reviewedAt?: string | null;
  createdAt?: string | null;
}

export interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  last: boolean;
}

export interface CreateSocialHubCircleRequest {
  name: string;
  description?: string;
  categoryCode?: string;
  privacyType?: 'COMMUNITY_PUBLIC' | 'PRIVATE' | 'INVITE_ONLY';
  approvalRequired?: boolean;
  maxMembers?: number;
  allowExternalMembers?: boolean;
  maxExternalMembers?: number;
  coverImageUrl?: string;
  timezone?: string;
  enabledCapabilities?: string[];
}

function asPage<T>(value: unknown): SpringPage<T> {
  if (Array.isArray(value)) {
    return { content: value as T[], totalElements: value.length, totalPages: 1, number: 0, size: value.length, last: true };
  }
  if (value && typeof value === 'object' && Array.isArray((value as SpringPage<T>).content)) {
    return value as SpringPage<T>;
  }
  return { content: [], totalElements: 0, totalPages: 0, number: 0, size: 0, last: true };
}

export const socialHubService = {
  async getBootstrap(): Promise<SocialHubBootstrap> {
    const res = await api.get<SocialHubBootstrap>(`${SOCIAL_HUB_BASE}/hub/bootstrap`);
    return res.data;
  },

  async getDashboard(): Promise<SocialHubDashboard> {
    const res = await api.get<SocialHubDashboard>(`${SOCIAL_HUB_BASE}/me/social-hub/dashboard`);
    return res.data;
  },

  async getMyCircles(page = 0, size = 20): Promise<SpringPage<SocialHubCircle>> {
    const res = await api.get<unknown>(`${SOCIAL_HUB_BASE}/me/circles?page=${page}&size=${size}`);
    return asPage<SocialHubCircle>(res.data);
  },

  async discoverCircles(params: {
    categoryCode?: string;
    privacyType?: string;
    capability?: string;
    q?: string;
    page?: number;
    size?: number;
  } = {}): Promise<SpringPage<SocialHubCircle>> {
    const query = new URLSearchParams();
    if (params.categoryCode) query.set('categoryCode', params.categoryCode);
    if (params.privacyType) query.set('privacyType', params.privacyType);
    if (params.capability) query.set('capability', params.capability);
    if (params.q) query.set('q', params.q);
    query.set('page', String(params.page ?? 0));
    query.set('size', String(params.size ?? 20));
    const res = await api.get<unknown>(`${SOCIAL_HUB_BASE}/circles/discover?${query.toString()}`);
    return asPage<SocialHubCircle>(res.data);
  },

  async getCircle(circleId: number): Promise<SocialHubCircle> {
    const res = await api.get<SocialHubCircle>(`${SOCIAL_HUB_BASE}/circles/${circleId}`);
    return res.data;
  },

  async createCircle(body: CreateSocialHubCircleRequest): Promise<SocialHubCircle> {
    const res = await api.post<SocialHubCircle>(`${SOCIAL_HUB_BASE}/circles`, body);
    return res.data;
  },

  async getCapabilities(circleId: number): Promise<SocialHubCapability[]> {
    const res = await api.get<SocialHubCapability[]>(`${SOCIAL_HUB_BASE}/circles/${circleId}/capabilities`);
    return res.data ?? [];
  },

  async updateCapabilities(
    circleId: number,
    capabilities: Record<string, boolean>,
    config?: Record<string, Record<string, unknown>>,
  ): Promise<SocialHubCapability[]> {
    const res = await api.put<SocialHubCapability[]>(
      `${SOCIAL_HUB_BASE}/circles/${circleId}/capabilities`,
      { capabilities, config },
    );
    return res.data ?? [];
  },

  async provisionModules(circleId: number): Promise<SocialHubCircle> {
    const res = await api.post<SocialHubCircle>(`${SOCIAL_HUB_BASE}/circles/${circleId}/provision-modules`, {});
    return res.data;
  },

  async getMembers(circleId: number): Promise<SocialHubMember[]> {
    const res = await api.get<SocialHubMember[]>(`${SOCIAL_HUB_BASE}/circles/${circleId}/members`);
    return res.data ?? [];
  },

  async leaveCircle(circleId: number): Promise<void> {
    await api.post(`${SOCIAL_HUB_BASE}/circles/${circleId}/leave`, {});
  },

  async requestToJoin(circleId: number, message?: string): Promise<SocialHubJoinRequest> {
    const res = await api.post<SocialHubJoinRequest>(
      `${SOCIAL_HUB_BASE}/circles/${circleId}/join-requests`,
      { message },
    );
    return res.data;
  },

  async getJoinRequests(circleId: number): Promise<SocialHubJoinRequest[]> {
    const res = await api.get<SocialHubJoinRequest[]>(`${SOCIAL_HUB_BASE}/circles/${circleId}/join-requests`);
    return res.data ?? [];
  },

  async approveJoinRequest(circleId: number, requestId: number): Promise<void> {
    await api.post(`${SOCIAL_HUB_BASE}/circles/${circleId}/join-requests/${requestId}/approve`, {});
  },

  async rejectJoinRequest(circleId: number, requestId: number): Promise<void> {
    await api.post(`${SOCIAL_HUB_BASE}/circles/${circleId}/join-requests/${requestId}/reject`, {});
  },

  async listMyInvitations(): Promise<SocialHubInvitation[]> {
    const res = await api.get<SocialHubInvitation[]>(`${SOCIAL_HUB_BASE}/invitations`);
    return res.data ?? [];
  },

  async acceptInvitation(inviteToken: string): Promise<SocialHubInvitation> {
    const res = await api.post<SocialHubInvitation>(`${SOCIAL_HUB_BASE}/invitations/accept`, { inviteToken });
    return res.data;
  },
};

export const SOCIAL_HUB_CAPABILITY_LABELS: Record<string, string> = {
  MEMBERSHIP: 'Members',
  CHAT: 'Chat',
  FEED_POLLS: 'Feed & Polls',
  EVENTS: 'Events',
  EXPENSES: 'Expenses',
  KITTY_LEDGER: 'Kitty Ledger',
  GAMES: 'Games',
  VENDORS: 'Vendors',
  ANALYTICS: 'Analytics',
};

export function enabledCapabilityCodes(circle: SocialHubCircle): string[] {
  return (circle.capabilities ?? [])
    .filter((capability) => capability.enabled)
    .map((capability) => capability.capabilityCode);
}

export function isHubAdmin(circle: SocialHubCircle): boolean {
  return circle.currentUserRole === 'OWNER' || circle.currentUserRole === 'ADMIN';
}
