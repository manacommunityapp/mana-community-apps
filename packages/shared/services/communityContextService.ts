import { apiClient, setTenantContext, tokenStore } from './apiClient';
import type { ModuleCatalogResponse } from '@/constants/modules';

export interface CommunityRoleContext {
  communityId: number;
  communityName?: string;
  roles: string[];
  flatNumbers?: string[];
  primaryFlatId?: number;
  primaryTowerId?: number;
  primaryTowerBlock?: string;
  isDefault?: boolean;
}

export interface MultiCommunityListResponse {
  userId: number;
  activeCommunityId: number;
  communities: CommunityRoleContext[];
}

export interface SwitchCommunityResponse {
  userId: string;
  token: string;
  refreshToken?: string;
  communityId: number;
  towerId?: number;
  flatId?: number;
  tower?: string;
  block?: string;
  flatNo?: string;
  role?: string;
  roles?: string[];
  enabledModules?: string[];
}

export async function fetchModuleCatalog(): Promise<ModuleCatalogResponse> {
  const { data } = await apiClient.get<ModuleCatalogResponse>('/community-modules/catalog');
  return data;
}

export async function fetchMyCommunities(): Promise<MultiCommunityListResponse> {
  const { data } = await apiClient.get<MultiCommunityListResponse>('/auth/communities');
  return data;
}

export async function switchActiveCommunityContext(
  communityId: number,
  flatId?: number,
): Promise<SwitchCommunityResponse> {
  const payload = flatId != null ? { communityId, flatId } : { communityId };
  const { data } = await apiClient.post<SwitchCommunityResponse>('/auth/switch-community', payload);
  if (data.token) {
    await tokenStore.setAccess(data.token);
  }
  if (data.refreshToken) {
    await tokenStore.setRefresh(data.refreshToken);
  }
  setTenantContext({
    communityId: data.communityId ?? communityId,
    towerId: data.towerId ?? null,
    flatId: data.flatId ?? null,
    userId: data.userId ?? null,
  });
  return data;
}
