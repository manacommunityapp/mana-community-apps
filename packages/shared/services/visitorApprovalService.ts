import api from './apiClient';
import { gateHeaders } from './gateIdentity';
import { VisitorDto } from './visitorService';

export interface PendingApproval {
  id: number;
  visitorName: string;
  visitorPhone?: string;
  vehicleNumber?: string;
  purpose: string;
  passType: string;
  photo?: string;
  passCode: string;
  arrivedAt: string;
  gate?: string;
  guardName?: string;
  expiresAt?: string;
  flatNumber?: string;
  approvalStatus?: 'PENDING' | 'APPROVED' | 'DENIED';
  approvalDecision?: string;
  denialReason?: string;
}

export interface WalkInRequest {
  visitorName: string;
  visitorPhone?: string;
  purpose: string;
  passType: string;
  vehicleNumber?: string;
  flatNumber: string;
  guardName?: string;
  idempotencyKey?: string;
}

export interface ApprovalDecision {
  approved: boolean;
  reason?: string;
}

export const visitorApprovalService = {
  async getPendingApprovals(): Promise<PendingApproval[]> {
    const res = await api.get<PendingApproval[]>('/visitors/pending');
    return res.data ?? [];
  },

  async approve(id: number): Promise<VisitorDto> {
    try {
      const res = await api.put<VisitorDto>(`/visitors/${id}/approve`);
      return res.data;
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.detail || err?.response?.data?.message;
      const error = new Error(
        status === 409
          ? 'Already decided by another household member. Refreshing status.'
          : msg || 'Failed to approve visitor.'
      ) as Error & { status?: number; isConflict?: boolean };
      error.status = status;
      error.isConflict = status === 409;
      throw error;
    }
  },

  async leaveAtGate(id: number): Promise<VisitorDto> {
    try {
      const res = await api.put<VisitorDto>(`/visitors/${id}/leave-at-gate`);
      return res.data;
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.detail || err?.response?.data?.message;
      const error = new Error(
        status === 409
          ? 'Already decided by another household member. Refreshing status.'
          : msg || 'Failed to instruct gate.'
      ) as Error & { status?: number; isConflict?: boolean };
      error.status = status;
      error.isConflict = status === 409;
      throw error;
    }
  },

  async reject(id: number, reason?: string): Promise<VisitorDto> {
    try {
      const res = await api.put<VisitorDto>(`/visitors/${id}/reject`, { reason });
      return res.data;
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.detail || err?.response?.data?.message;
      const error = new Error(
        status === 409
          ? 'Already decided by another household member. Refreshing status.'
          : msg || 'Failed to reject visitor.'
      ) as Error & { status?: number; isConflict?: boolean };
      error.status = status;
      error.isConflict = status === 409;
      throw error;
    }
  },

  async getPendingCount(): Promise<number> {
    const res = await api.get<PendingApproval[]>('/visitors/pending');
    return res.data?.length ?? 0;
  },

  async createWalkInRequest(req: WalkInRequest): Promise<PendingApproval> {
    try {
      const key =
        req.idempotencyKey ||
        `walkin_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const res = await api.post<PendingApproval>(
        '/visitors/walk-in',
        { ...req, idempotencyKey: key },
        { headers: { 'Idempotency-Key': key, ...(await gateHeaders()) } }
      );
      return res.data;
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to send approval request to resident.');
    }
  },

  /** Asks the server to ring the resident; numbers are never sent to the device. */
  async callResident(id: number): Promise<{ placed: boolean; message: string }> {
    const res = await api.post<{ placed: boolean; message: string }>(`/visitors/${id}/call-resident`);
    return res.data;
  },

  async pollApprovalStatus(id: number): Promise<PendingApproval | null> {
    const res = await api.get<PendingApproval>(`/visitors/${id}/approval-status`);
    return res.data ?? null;
  },
};
