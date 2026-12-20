import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { setTenantContext } from '@/services/apiClient';
import { useAuth } from '@/hooks/useAuth';

interface TenantContextValue {
  communityId: number | null;
  communityName: string | null;
  towerId: number | null;
  towerName: string | null;
  flatId: number | null;
  flatNumber: string | null;
  userId: number | null;
  isResolved: boolean;
  setTenantInfo: (
    communityId: number | null,
    communityName?: string | null,
    unit?: { towerId?: number | null; towerName?: string | null; flatId?: number | null; flatNumber?: string | null; userId?: number | null },
  ) => void;
}

const TenantCtx = createContext<TenantContextValue>({
  communityId: null,
  communityName: null,
  towerId: null,
  towerName: null,
  flatId: null,
  flatNumber: null,
  userId: null,
  isResolved: false,
  setTenantInfo: () => {},
});

// React Native compatible base64 decoder for JWT
function base64Decode(input: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  // Replace URL-safe base64 chars and add padding
  const str = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = str + '='.repeat((4 - (str.length % 4)) % 4);
  let result = '';
  let i = 0;
  while (i < padded.length) {
    const b0 = chars.indexOf(padded[i++]);
    const b1 = chars.indexOf(padded[i++]);
    const b2 = chars.indexOf(padded[i++]);
    const b3 = chars.indexOf(padded[i++]);
    result += String.fromCharCode((b0 << 2) | (b1 >> 4));
    if (b2 < 64) result += String.fromCharCode(((b1 & 0xf) << 4) | (b2 >> 2));
    if (b3 < 64) result += String.fromCharCode(((b2 & 0x3) << 6) | b3);
  }
  // Decode UTF-8
  try {
    return decodeURIComponent(
      result.split('').map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''),
    );
  } catch {
    return result;
  }
}

function parseNumericClaim(raw: unknown): number | null {
  if (raw == null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function extractContextFromJwt(token: string): {
  communityId: number | null;
  towerId: number | null;
  flatId: number | null;
  userId: number | null;
} {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return { communityId: null, towerId: null, flatId: null, userId: null };
    }
    const payload = JSON.parse(base64Decode(parts[1]));
    return {
      communityId: parseNumericClaim(payload.communityId ?? payload.community_id ?? payload.cid ?? null),
      towerId: parseNumericClaim(payload.towerId ?? payload.tower_id ?? null),
      flatId: parseNumericClaim(payload.flatId ?? payload.flat_id ?? null),
      userId: parseNumericClaim(payload.uid ?? payload.userId ?? null),
    };
  } catch {
    return { communityId: null, towerId: null, flatId: null, userId: null };
  }
}

const TOKEN_KEY = 'mana_access_token';

function getToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null);
  }
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [value, setValue] = useState<{
    communityId: number | null;
    communityName: string | null;
    towerId: number | null;
    towerName: string | null;
    flatId: number | null;
    flatNumber: string | null;
    userId: number | null;
    isResolved: boolean;
  }>({
    communityId: null,
    communityName: null,
    towerId: null,
    towerName: null,
    flatId: null,
    flatNumber: null,
    userId: null,
    isResolved: false,
  });

  const setTenantInfo = useCallback(
    (
      communityId: number | null,
      communityName?: string | null,
      unit?: { towerId?: number | null; towerName?: string | null; flatId?: number | null; flatNumber?: string | null; userId?: number | null },
    ) => {
      setValue((prev) => ({
        ...prev,
        communityId,
        communityName: communityName !== undefined ? communityName : prev.communityName,
        towerId: unit?.towerId !== undefined ? unit.towerId : prev.towerId,
        towerName: unit?.towerName !== undefined ? unit.towerName : prev.towerName,
        flatId: unit?.flatId !== undefined ? unit.flatId : prev.flatId,
        flatNumber: unit?.flatNumber !== undefined ? unit.flatNumber : prev.flatNumber,
        userId: unit?.userId !== undefined ? unit.userId : prev.userId,
        isResolved: true,
      }));
      setTenantContext({
        communityId,
        ...(unit?.towerId !== undefined ? { towerId: unit.towerId } : {}),
        ...(unit?.flatId !== undefined ? { flatId: unit.flatId } : {}),
        ...(unit?.userId !== undefined ? { userId: unit.userId } : {}),
      });
    },
    [],
  );

  useEffect(() => {
    // 1. Initial resolution from stored token
    getToken().then((token) => {
      if (!token) {
        setValue((prev) => ({
          ...prev,
          communityId: null,
          communityName: null,
          towerId: null,
          towerName: null,
          flatId: null,
          flatNumber: null,
          userId: null,
          isResolved: true,
        }));
        setTenantContext(null);
        return;
      }
      const fromJwt = extractContextFromJwt(token);
      setValue((prev) => ({
        ...prev,
        communityId: fromJwt.communityId,
        towerId: fromJwt.towerId,
        flatId: fromJwt.flatId,
        userId: fromJwt.userId,
        isResolved: true,
      }));
      setTenantContext(fromJwt);
    });

    // 2. Reactively subscribe to useAuth state changes
    const unsub = useAuth.subscribe((state) => {
      const cid = state.user?.communityId ?? null;
      const cname = state.user?.communityName ?? (typeof state.user?.community === 'object' ? (state.user?.community as any)?.name : null) ?? null;
      const tid = state.user?.towerId ?? null;
      const tname = state.user?.tower ?? state.user?.block ?? null;
      const fid = state.user?.flatId ?? null;
      const fnum = state.user?.flatNumber ?? state.user?.flatNo ?? null;
      const uid = state.user?.id ?? null;
      setValue({
        communityId: cid,
        communityName: cname,
        towerId: tid,
        towerName: tname,
        flatId: fid,
        flatNumber: fnum,
        userId: uid,
        isResolved: true,
      });
      setTenantContext({ communityId: cid, towerId: tid, flatId: fid, userId: uid });
    });

    return () => unsub();
  }, []);

  // Sync IDs into apiClient whenever any context ID changes
  useEffect(() => {
    setTenantContext({
      communityId: value.communityId,
      towerId: value.towerId,
      flatId: value.flatId,
      userId: value.userId,
    });
  }, [value.communityId, value.towerId, value.flatId, value.userId]);

  const contextValue: TenantContextValue = {
    ...value,
    setTenantInfo,
  };

  return <TenantCtx.Provider value={contextValue}>{children}</TenantCtx.Provider>;
}

export function useTenantContext(): TenantContextValue {
  return useContext(TenantCtx);
}

export const useTenant = useTenantContext;

