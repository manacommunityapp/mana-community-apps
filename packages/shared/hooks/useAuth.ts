import { create } from 'zustand';
import { authService } from '@/services/authService';
import { appLockService } from '@/services/appLockService';
import { tokenStore, setAuthExpiredHandler, setTenantContext } from '@/services/apiClient';
import { switchActiveCommunityContext, fetchModuleCatalog, type SwitchCommunityResponse } from '@/services/communityContextService';
import type { UserProfileResponse, LoginRequest, RegisterRequest } from '@/types/api';
import { ROLE_PERMISSIONS, ROLE_ALIASES, type UserRole } from '@/constants/permissions';
import { normalizeRoles } from '@/constants/roleAliases';
import { isModuleEnabledInList, syncModuleCatalogAliases } from '@/constants/modules';
import { currentAppId } from '@/platform/currentApp';
import { requestQueue, resolveQueueRoleVersion, type QueueOperation } from '@/services/requestQueue';
import { durableStorageAdapter } from '@/services/storageAdapter';
import { workforceAccessService } from '@/services/workforceAccessService';

export type UserPersona = 'RESIDENT' | 'ADMIN' | 'STAFF' | 'VENDOR';

interface AuthState {
  user: UserProfileResponse | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isPending: boolean;
  isRejected: boolean;
  /** True when the app launched offline and is showing a cached profile */
  isOffline: boolean;

  // Computed role & module state
  roles: string[];
  workforceCapabilities: string[];
  workforceLoaded: boolean;
  permissions: string[];
  enabledModules: string[];
  activePersona: UserPersona;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isGuard: boolean;
  isVendor: boolean;
  isAnyAdmin: boolean;

  // Evaluation helpers
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (...permissions: string[]) => boolean;
  hasModule: (moduleKey: string) => boolean;
  hasRole: (...roles: string[]) => boolean;

  // Actions
  login: (data: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  loadUser: () => Promise<void>;
  updateUser: (user: UserProfileResponse) => void;
  switchPersona: (persona: UserPersona) => void;
  switchCommunity: (communityId: number, flatId?: number) => Promise<SwitchCommunityResponse>;
}

export function computeEffectivePermissions(roles: string[], directPermissions?: string[]): string[] {
  const perms = new Set<string>(directPermissions || []);
  for (const r of roles) {
    const roleKey = r.trim().toUpperCase() as UserRole;
    let rp = ROLE_PERMISSIONS[roleKey];
    if (!rp) {
      const aliases = ROLE_ALIASES[roleKey] || [];
      for (const alias of aliases) {
        if (ROLE_PERMISSIONS[alias as UserRole]) {
          rp = ROLE_PERMISSIONS[alias as UserRole];
          break;
        }
      }
    }
    if (!rp) continue;
    if (rp.includes('*')) {
      return ['*'];
    }
    for (const p of rp) {
      perms.add(p);
    }
  }
  return Array.from(perms);
}

function computeRoles(user: UserProfileResponse | null): string[] {
  if (!user) return [];
  if (user.roles && user.roles.length > 0) {
    return normalizeRoles(user.roles);
  }
  if (user.role) {
    return normalizeRoles(user.role.split(','));
  }
  return [];
}

function resolvePrimaryPersona(roles: string[]): UserPersona {
  const roleSet = new Set(roles);
  if (roleSet.has('SUPER_ADMIN') || roleSet.has('ADMIN') || roleSet.has('COMMUNITY_ADMIN')) {
    return 'ADMIN';
  }
  if (roleSet.has('GUARD') || roleSet.has('SECURITY_GUARD') || roleSet.has('STAFF') || roleSet.has('CASHIER')) {
    return 'STAFF';
  }
  if (roleSet.has('VENDOR') || roleSet.has('SPORTS_VENDOR')) {
    return 'VENDOR';
  }
  return 'RESIDENT';
}

const WORKFORCE_CAPS_KEY = (userId: number | string) => `@mana/workforce_caps_v1/${userId}`;

function allowedQueueOperations(roles: string[], capabilities: string[] = []): Set<QueueOperation['type']> {
  const combined = new Set([...roles, ...capabilities].map((r) => String(r ?? '').trim().toUpperCase()));
  const allowed = new Set<QueueOperation['type']>(['MARK_BILL_PAID']);
  if (
    combined.has('GUARD') ||
    combined.has('SECURITY') ||
    combined.has('ADMIN') ||
    combined.has('COMMUNITY_ADMIN') ||
    combined.has('SUPER_ADMIN') ||
    combined.has('VISITORS_ADMIN')
  ) {
    allowed.add('GATE_VISITOR_CHECK_IN');
    allowed.add('GATE_SCHOOL_BUS_ENTRY');
    allowed.add('GATE_DIGITAL_PASS_SCAN');
    allowed.add('VISITOR_CHECK_IN');
    allowed.add('VISITOR_CHECK_OUT');
    allowed.add('VISITOR_DENY');
    allowed.add('VISITOR_PHOTO');
    allowed.add('EXPRESS_CLEARANCE');
  } else if (
    combined.has('VENDOR') ||
    combined.has('SPORTS_VENDOR') ||
    combined.has('STAFF') ||
    combined.has('DELIVERY_STAFF') ||
    combined.has('FIELD_DELIVERY')
  ) {
    allowed.add('EXPRESS_CLEARANCE');
  }
  return allowed;
}

async function enrichUserProfile(
  user: UserProfileResponse,
  fallbackCid?: number,
  fallbackModules?: string[]
): Promise<UserProfileResponse> {
  const cid = user.communityId ?? fallbackCid ?? null;
  let enabledMods = (user.enabledModules && user.enabledModules.length > 0)
    ? user.enabledModules
    : (fallbackModules || []);
  let commName = user.communityName ?? (typeof user.community === 'object' ? (user.community as any)?.name : null);

  if (cid || user.id || user.towerId || user.flatId) {
    setTenantContext({
      communityId: cid,
      towerId: user.towerId ?? null,
      flatId: user.flatId ?? null,
      userId: user.id ?? null,
    });
    if (cid != null && (!commName || enabledMods.length === 0)) {
      try {
        const comm = await authService.getCommunityDetails(cid);
        if (comm?.name) commName = comm.name;
        if (enabledMods.length === 0 && comm?.enabledModules?.length) {
          enabledMods = comm.enabledModules;
        }
      } catch {
        // Graceful fallback if offline or backend route fails
      }
    }
  }

  return {
    ...user,
    communityId: cid ?? undefined,
    communityName: commName,
    enabledModules: enabledMods,
  };
}

// Invalidates profile/login work that began before a logout or newer sign-in.
let authSessionGeneration = 0;

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  isPending: false,
  isRejected: false,
  isOffline: false,

  roles: [],
  workforceCapabilities: [],
  workforceLoaded: false,
  permissions: [],
  enabledModules: [],
  activePersona: 'RESIDENT',
  isAdmin: false,
  isSuperAdmin: false,
  isGuard: false,
  isVendor: false,
  isAnyAdmin: false,

  hasPermission: (permission: string): boolean => {
    const { permissions, isSuperAdmin } = get();
    if (isSuperAdmin || permissions.includes('*')) return true;
    return permissions.includes(permission);
  },

  hasAnyPermission: (...perms: string[]): boolean => {
    const { permissions, isSuperAdmin } = get();
    if (isSuperAdmin || permissions.includes('*')) return true;
    return perms.some(p => permissions.includes(p));
  },

  hasModule: (moduleKey: string): boolean => {
    const { enabledModules, isSuperAdmin, user } = get();
    if (isSuperAdmin && (!user?.communityId || moduleKey.toUpperCase() === 'ADMIN_HUB')) return true;
    return isModuleEnabledInList(enabledModules, moduleKey, user?.communityId);
  },

  hasRole: (...checkRoles: string[]): boolean => {
    const { roles, isSuperAdmin } = get();
    if (isSuperAdmin) return true;
    const upperRoles = checkRoles.map(r => r.trim().toUpperCase());
    return upperRoles.some(r => {
      if (roles.includes(r)) return true;
      const aliases = ROLE_ALIASES[r] || [];
      return aliases.some(alias => roles.includes(alias));
    });
  },

  switchPersona: (persona: UserPersona) => {
    set({ activePersona: persona });
  },

  loadUser: async () => {
    const generation = authSessionGeneration;
    const isCurrentSession = () => generation === authSessionGeneration;
    const clearAndSignOut = async () => {
      if (!isCurrentSession()) return;
      await tokenStore.clearAll().catch(() => undefined);
      if (!isCurrentSession()) return;
      setTenantContext(null);
      set({
        user: null, isAuthenticated: false, isLoading: false, isOffline: false,
        roles: [], workforceCapabilities: [], workforceLoaded: false, permissions: [], enabledModules: [],
        activePersona: 'RESIDENT', isPending: false, isRejected: false,
        isAdmin: false, isSuperAdmin: false, isGuard: false, isVendor: false, isAnyAdmin: false,
      });
    };

    const applyUser = (user: UserProfileResponse, offline: boolean) => {
      if (!isCurrentSession()) return;
      const roles = computeRoles(user);
      const roleSet = new Set(roles);
      const isSuperAdmin = roleSet.has('SUPER_ADMIN') || roleSet.has('SUPERADMIN');
      const isAdmin = isSuperAdmin || roleSet.has('ADMIN') || roleSet.has('COMMUNITY_ADMIN');
      const isGuard = roleSet.has('GUARD') || roleSet.has('SECURITY_GUARD');
      const isVendor = roleSet.has('VENDOR');
      const isAnyAdmin = isSuperAdmin || roles.some(r => r.includes('ADMIN'));
      const permissions = computeEffectivePermissions(roles, user.permissions);
      setTenantContext({
        communityId: user.communityId ?? null,
        towerId: user.towerId ?? null,
        flatId: user.flatId ?? null,
        userId: user.id ?? null,
      });
      set({
        user,
        isAuthenticated: true,
        isLoading: false,
        isOffline: offline,
        roles,
        permissions,
        enabledModules: user.enabledModules || [],
        activePersona: resolvePrimaryPersona(roles),
        isAdmin,
        isSuperAdmin,
        isGuard,
        isVendor,
        isAnyAdmin,
      });
      if (user.id) {
        const uid = Number(user.id);
        void requestQueue.evictStaleForContext({
          userId: uid,
          activeCommunityId: user.communityId ?? null,
          activeAppId: currentAppId,
          currentRoleVersion: resolveQueueRoleVersion(roles, user.roleChangedAt),
          allowedOperationTypes: allowedQueueOperations(roles),
        }).catch(() => undefined);

        void (async () => {
          const cachedRaw = await durableStorageAdapter.getItem(WORKFORCE_CAPS_KEY(uid)).catch(() => null);
          let cachedCaps: string[] = [];
          if (cachedRaw) {
            try {
              const parsed = JSON.parse(cachedRaw);
              if (Array.isArray(parsed)) cachedCaps = parsed;
            } catch {
              cachedCaps = [];
            }
          }
          if (cachedCaps.length > 0 && isCurrentSession()) {
            set({ workforceCapabilities: cachedCaps });
          }
          try {
            const access = await workforceAccessService.getMyAccess();
            if (!isCurrentSession()) return;
            const caps = access.derivedCapabilities ?? [];
            await durableStorageAdapter.setItem(WORKFORCE_CAPS_KEY(uid), JSON.stringify(caps)).catch(() => undefined);
            set({ workforceCapabilities: caps, workforceLoaded: true });
          } catch {
            if (!isCurrentSession()) return;
            set({ workforceCapabilities: cachedCaps, workforceLoaded: true });
          }
        })();
      }
    };

    try {
      const token = await tokenStore.getAccess();
      if (!isCurrentSession()) return;
      if (!token) {
        await clearAndSignOut();
        return;
      }

      try {
        let user = await authService.getProfile();
        if (!isCurrentSession()) return;
        user = await enrichUserProfile(user);
        applyUser(user, false);
        fetchModuleCatalog().then(syncModuleCatalogAliases).catch(() => {});
      } catch (err: any) {
        if (!isCurrentSession()) return;
        const status: number | undefined = err?.response?.status;

        // 401/403 means the server explicitly rejected the token — sign out.
        if (status === 401 || status === 403) {
          await clearAndSignOut();
          return;
        }

        // A failed refresh clears the token store. Don't restore an offline
        // cached profile in that case; the server has ended this session.
        const remainingAccessToken = await tokenStore.getAccess().catch(() => null);
        if (!isCurrentSession()) return;
        if (!remainingAccessToken) {
          await clearAndSignOut();
          return;
        }

        // Network error or other non-auth failure: try the encrypted profile cache so
        // the user stays logged in and can use cached screens offline.
        const cached = await tokenStore.getCachedProfile().catch(() => null);
        if (!isCurrentSession()) return;
        if (cached) {
          try {
            const cachedUser = JSON.parse(cached) as UserProfileResponse;
            const enriched = await enrichUserProfile(cachedUser).catch(() => cachedUser);
            applyUser(enriched, true);
            return;
          } catch {
            // Corrupt JSON (schema change from an app update) — clear and re-login.
            await clearAndSignOut();
            return;
          }
        }

        // No cache available — cannot restore session offline.
        await clearAndSignOut();
      }
    } catch {
      await clearAndSignOut();
    }
  },

  login: async (data) => {
    const generation = ++authSessionGeneration;
    await appLockService.setSessionLocked(false);
    await appLockService.setIdleBackgroundedAt(null);
    const res = await authService.login(data);
    if (generation !== authSessionGeneration) {
      const [accessToken, refreshToken] = await Promise.all([
        tokenStore.getAccess().catch(() => null),
        tokenStore.getRefresh().catch(() => null),
      ]);
      if (accessToken === res.token && refreshToken === res.refreshToken) {
        await tokenStore.clearAll().catch(() => undefined);
      }
      return;
    }
    setTenantContext({
      communityId: res?.communityId ?? null,
      towerId: res?.towerId ?? null,
      flatId: res?.flatId ?? null,
      userId: res?.userId ?? null,
    });
    const resolvedName = res.fullName || res.userId || 'Neighbor';
    const roles = (res as any)?.roles && (res as any).roles.length > 0
      ? (res as any).roles
      : (res.role ? [res.role.toUpperCase()] : ['RESIDENT']);
    const roleSet = new Set(roles);
    const isSuperAdmin = roleSet.has('SUPER_ADMIN') || roleSet.has('SUPERADMIN');
    const isAdmin = isSuperAdmin || roleSet.has('ADMIN') || roleSet.has('COMMUNITY_ADMIN');
    const isGuard = roleSet.has('GUARD') || roleSet.has('SECURITY_GUARD');
    const isVendor = roleSet.has('VENDOR');
    const isAnyAdmin = isSuperAdmin || roles.some((r: string) => r.includes('ADMIN'));

    const initialUser: UserProfileResponse = {
      id: Number(res.userId) || 0,
      name: resolvedName,
      fullName: resolvedName,
      email: res.email || '',
      role: res.role || 'RESIDENT',
      roles,
      communityId: res.communityId,
      towerId: res.towerId,
      flatId: res.flatId,
      tower: res.tower,
      block: res.block,
      flatNo: res.flatNo,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      enabledModules: res.enabledModules || [],
      permissions: res.permissions || [],
    };

    const permissions = computeEffectivePermissions(roles, res.permissions);

    set({
      user: initialUser,
      isAuthenticated: true,
      isLoading: false,
      roles,
      permissions,
      enabledModules: initialUser.enabledModules || [],
      activePersona: resolvePrimaryPersona(roles),
      isAdmin,
      isSuperAdmin,
      isGuard,
      isVendor,
      isAnyAdmin,
    });

    if (initialUser.id) {
      const uid = initialUser.id;
      void workforceAccessService.getMyAccess()
        .then(async (access) => {
          if (generation !== authSessionGeneration) return;
          const caps = access.derivedCapabilities ?? [];
          await durableStorageAdapter.setItem(WORKFORCE_CAPS_KEY(uid), JSON.stringify(caps)).catch(() => undefined);
          set({ workforceCapabilities: caps, workforceLoaded: true });
        })
        .catch(() => {
          if (generation === authSessionGeneration) {
            set({ workforceLoaded: true });
          }
        });
    }

    // Background profile hydration with community enrichment
    authService.getProfile()
      .then(async (fullUser) => {
        const enrichedUser = await enrichUserProfile(fullUser, res.communityId, res.enabledModules);
        if (generation !== authSessionGeneration) return;
        const fullRoles = computeRoles(enrichedUser);
        const fullRoleSet = new Set(fullRoles);
        const fullPermissions = computeEffectivePermissions(
          fullRoles,
          (enrichedUser.permissions && enrichedUser.permissions.length > 0) ? enrichedUser.permissions : res.permissions
        );
        setTenantContext({
          communityId: enrichedUser.communityId ?? null,
          towerId: enrichedUser.towerId ?? res.towerId ?? null,
          flatId: enrichedUser.flatId ?? res.flatId ?? null,
          userId: enrichedUser.id ?? res.userId ?? null,
        });
        set({
          user: enrichedUser,
          roles: fullRoles,
          permissions: fullPermissions,
          enabledModules: enrichedUser.enabledModules || res.enabledModules || [],
          activePersona: resolvePrimaryPersona(fullRoles),
          isAdmin: fullRoleSet.has('SUPER_ADMIN') || fullRoleSet.has('ADMIN') || fullRoleSet.has('COMMUNITY_ADMIN'),
          isSuperAdmin: fullRoleSet.has('SUPER_ADMIN') || fullRoleSet.has('SUPERADMIN'),
          isGuard: fullRoleSet.has('GUARD') || fullRoleSet.has('SECURITY_GUARD'),
          isVendor: fullRoleSet.has('VENDOR'),
          isAnyAdmin: fullRoleSet.has('SUPER_ADMIN') || fullRoles.some(r => r.includes('ADMIN')),
        });
      })
      .catch(async () => {
        if (generation !== authSessionGeneration) return;
        const enriched = await enrichUserProfile(initialUser, res.communityId, res.enabledModules);
        if (generation !== authSessionGeneration) return;
        setTenantContext({
          communityId: enriched.communityId ?? null,
          towerId: enriched.towerId ?? null,
          flatId: enriched.flatId ?? null,
          userId: enriched.id ?? null,
        });
        set({ user: enriched });
      });
  },

  register: async (data) => {
    const generation = ++authSessionGeneration;
    const res = await authService.register(data);
    if (generation !== authSessionGeneration) {
      const [accessToken, refreshToken] = await Promise.all([
        tokenStore.getAccess().catch(() => null),
        tokenStore.getRefresh().catch(() => null),
      ]);
      if (accessToken === res.token && refreshToken === res.refreshToken) {
        await tokenStore.clearAll().catch(() => undefined);
      }
      return;
    }
    setTenantContext({
      communityId: res?.communityId ?? null,
      towerId: res?.towerId ?? null,
      flatId: res?.flatId ?? null,
      userId: res?.userId ?? null,
    });
    const resolvedName = res.fullName || res.userId || 'Neighbor';
    const roles = (res as any)?.roles && (res as any).roles.length > 0
      ? (res as any).roles
      : (res.role ? [res.role.toUpperCase()] : ['RESIDENT']);
    const roleSet = new Set(roles);
    const isSuperAdmin = roleSet.has('SUPER_ADMIN') || roleSet.has('SUPERADMIN');
    const isAdmin = isSuperAdmin || roleSet.has('ADMIN') || roleSet.has('COMMUNITY_ADMIN');
    const isGuard = roleSet.has('GUARD') || roleSet.has('SECURITY_GUARD');
    const isVendor = roleSet.has('VENDOR');
    const isAnyAdmin = isSuperAdmin || roles.some((r: string) => r.includes('ADMIN'));

    const initialUser: UserProfileResponse = {
      id: Number(res.userId) || 0,
      name: resolvedName,
      fullName: resolvedName,
      email: res.email || '',
      role: res.role || 'RESIDENT',
      roles,
      communityId: res.communityId,
      towerId: res.towerId,
      flatId: res.flatId,
      tower: res.tower,
      block: res.block,
      flatNo: res.flatNo,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      enabledModules: res.enabledModules || [],
      permissions: res.permissions || [],
    };

    const permissions = computeEffectivePermissions(roles, res.permissions);

    set({
      user: initialUser,
      isAuthenticated: true,
      isLoading: false,
      roles,
      permissions,
      enabledModules: initialUser.enabledModules || [],
      activePersona: resolvePrimaryPersona(roles),
      isAdmin,
      isSuperAdmin,
      isGuard,
      isVendor,
      isAnyAdmin,
    });

    if (initialUser.id) {
      const uid = initialUser.id;
      void workforceAccessService.getMyAccess()
        .then(async (access) => {
          if (generation !== authSessionGeneration) return;
          const caps = access.derivedCapabilities ?? [];
          await durableStorageAdapter.setItem(WORKFORCE_CAPS_KEY(uid), JSON.stringify(caps)).catch(() => undefined);
          set({ workforceCapabilities: caps, workforceLoaded: true });
        })
        .catch(() => {
          if (generation === authSessionGeneration) {
            set({ workforceLoaded: true });
          }
        });
    }

    // Background profile hydration with community enrichment
    authService.getProfile()
      .then(async (fullUser) => {
        const enrichedUser = await enrichUserProfile(fullUser, res.communityId, res.enabledModules);
        if (generation !== authSessionGeneration) return;
        const fullRoles = computeRoles(enrichedUser);
        const fullRoleSet = new Set(fullRoles);
        const fullPermissions = computeEffectivePermissions(
          fullRoles,
          (enrichedUser.permissions && enrichedUser.permissions.length > 0) ? enrichedUser.permissions : res.permissions
        );
        setTenantContext({
          communityId: enrichedUser.communityId ?? null,
          towerId: enrichedUser.towerId ?? res.towerId ?? null,
          flatId: enrichedUser.flatId ?? res.flatId ?? null,
          userId: enrichedUser.id ?? res.userId ?? null,
        });
        set({
          user: enrichedUser,
          roles: fullRoles,
          permissions: fullPermissions,
          enabledModules: enrichedUser.enabledModules || res.enabledModules || [],
          activePersona: resolvePrimaryPersona(fullRoles),
          isAdmin: fullRoleSet.has('SUPER_ADMIN') || fullRoleSet.has('ADMIN') || fullRoleSet.has('COMMUNITY_ADMIN'),
          isSuperAdmin: fullRoleSet.has('SUPER_ADMIN') || fullRoleSet.has('SUPERADMIN'),
          isGuard: fullRoleSet.has('GUARD') || fullRoleSet.has('SECURITY_GUARD'),
          isVendor: fullRoleSet.has('VENDOR'),
          isAnyAdmin: fullRoleSet.has('SUPER_ADMIN') || fullRoles.some(r => r.includes('ADMIN')),
        });
      })
      .catch(async () => {
        if (generation !== authSessionGeneration) return;
        const enriched = await enrichUserProfile(initialUser, res.communityId, res.enabledModules);
        if (generation !== authSessionGeneration) return;
        setTenantContext({
          communityId: enriched.communityId ?? null,
          towerId: enriched.towerId ?? null,
          flatId: enriched.flatId ?? null,
          userId: enriched.id ?? null,
        });
        set({ user: enriched });
      });
  },

  logout: async () => {
    const previousUserId = get().user?.id;
    ++authSessionGeneration;
    setTenantContext(null);
    await appLockService.setSessionLocked(false);
    await appLockService.setIdleBackgroundedAt(null);
    if (previousUserId) {
      await requestQueue.pruneNonGatePendingForUser(Number(previousUserId), currentAppId).catch(() => undefined);
    }
    set({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isOffline: false,
      isPending: false,
      isRejected: false,
      roles: [],
      workforceCapabilities: [],
      workforceLoaded: false,
      permissions: [],
      enabledModules: [],
      activePersona: 'RESIDENT',
      isAdmin: false,
      isSuperAdmin: false,
      isGuard: false,
      isVendor: false,
      isAnyAdmin: false,
    });
    await authService.logout().catch(() => undefined);
  },

  updateUser: (user) => {
    const roles = computeRoles(user);
    const roleSet = new Set(roles);
    const isSuperAdmin = roleSet.has('SUPER_ADMIN') || roleSet.has('SUPERADMIN');
    const isAdmin = isSuperAdmin || roleSet.has('ADMIN') || roleSet.has('COMMUNITY_ADMIN');
    const isGuard = roleSet.has('GUARD') || roleSet.has('SECURITY_GUARD');
    const isVendor = roleSet.has('VENDOR');
    const isAnyAdmin = isSuperAdmin || roles.some((r: string) => r.includes('ADMIN'));
    const permissions = computeEffectivePermissions(roles, user.permissions);
    const workforceCapabilities = get().workforceCapabilities;

    setTenantContext({
      communityId: user.communityId ?? null,
      towerId: user.towerId ?? null,
      flatId: user.flatId ?? null,
      userId: user.id ?? null,
    });

    if (user.id) {
      void requestQueue.evictStaleForContext({
        userId: Number(user.id),
        activeCommunityId: user.communityId ?? null,
        activeAppId: currentAppId,
        currentRoleVersion: resolveQueueRoleVersion(roles, user.roleChangedAt),
        allowedOperationTypes: allowedQueueOperations(roles, workforceCapabilities),
      }).catch(() => undefined);
    }

    set({
      user,
      roles,
      permissions,
      enabledModules: user.enabledModules || [],
      isAdmin,
      isSuperAdmin,
      isGuard,
      isVendor,
      isAnyAdmin,
    });
  },

  switchCommunity: async (communityId: number, flatId?: number) => {
    const uid = get().user?.id;
    const res = await switchActiveCommunityContext(communityId, flatId);
    if (uid) {
      await requestQueue.evictStaleForContext({
        userId: Number(uid),
        activeCommunityId: communityId,
        activeAppId: currentAppId,
        reason: 'Switched community workspace before offline sync.',
      }).catch(() => undefined);
    }
    await get().loadUser();
    return res;
  },
}));

setAuthExpiredHandler(() => {
  const previousUserId = useAuth.getState().user?.id;
  ++authSessionGeneration;
  setTenantContext(null);
  if (previousUserId) {
    void requestQueue.pruneNonGatePendingForUser(Number(previousUserId), currentAppId).catch(() => undefined);
  }
  void appLockService.setSessionLocked(false);
  void appLockService.setIdleBackgroundedAt(null);
  useAuth.setState({
    user: null,
    isAuthenticated: false,
    isLoading: false,
    isOffline: false,
    isPending: false,
    isRejected: false,
    roles: [],
    workforceCapabilities: [],
    workforceLoaded: false,
    permissions: [],
    enabledModules: [],
    activePersona: 'RESIDENT',
    isAdmin: false,
    isSuperAdmin: false,
    isGuard: false,
    isVendor: false,
    isAnyAdmin: false,
  });
});

