import api from './apiClient';
import type {
  GovernanceStatsDto,
  MeetingDto,
  ProposalDto,
  BallotDto,
  ResolutionDto,
  VaultDocumentDto,
} from '@/types/governance';

export type ElectionPhase = 'NOMINATION' | 'VOTING' | 'RESULTS' | 'UPCOMING';
export type MCPosition = 'PRESIDENT' | 'SECRETARY' | 'TREASURER' | 'JOINT_SECRETARY' | 'GENERAL_MEMBER';

export interface ElectionCandidate {
  id: string;
  name: string;
  flat: string;
  position: MCPosition;
  yearsInSociety: number;
  manifesto: string;
  votesCount?: number;
  hasUserVoted?: boolean;
  isWinner?: boolean;
}

export interface ElectionDto {
  id: string;
  title: string;
  phase: ElectionPhase;
  nominationDeadline: string;
  votingStart: string;
  votingEnd: string;
  totalEligibleVoters: number;
  totalVotesCast: number;
  hasUserVoted: boolean;
  userVotedCandidateId?: string;
  candidates: ElectionCandidate[];
  positions: MCPosition[];
  year: number;
}

const POSITION_LABELS: Record<MCPosition, string> = {
  PRESIDENT: 'President',
  SECRETARY: 'Secretary',
  TREASURER: 'Treasurer',
  JOINT_SECRETARY: 'Joint Secretary',
  GENERAL_MEMBER: 'General Member',
};

export const governanceService = {
  async getStats(): Promise<GovernanceStatsDto> {
    const res = await api.get<GovernanceStatsDto>('/governance/stats');
    return res.data;
  },

  async getMeetings(type?: 'AGM' | 'EGM' | 'PAST'): Promise<MeetingDto[]> {
    const res = await api.get<MeetingDto[]>('/governance/meetings', {
      params: { type },
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async getMeetingById(id: string): Promise<MeetingDto | undefined> {
    const res = await api.get<MeetingDto>(`/governance/meetings/${id}`);
    return res.data;
  },

  async confirmAttendance(meetingId: string, mode: 'PHYSICAL' | 'ONLINE' | 'PROXY', proxyNominee?: string): Promise<void> {
    await api.post(`/governance/meetings/${meetingId}/rsvp`, { mode, proxyNominee });
  },

  async getProposals(category?: string): Promise<ProposalDto[]> {
    const res = await api.get<ProposalDto[]>('/governance/proposals', {
      params: { category },
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async supportProposal(proposalId: string): Promise<{ success: boolean; supportCount: number; hasUserSupported: boolean }> {
    const res = await api.post<{ success: boolean; supportCount: number; hasUserSupported: boolean }>(
      `/governance/proposals/${proposalId}/support`
    );
    return res.data;
  },

  async createProposal(data: Partial<ProposalDto>): Promise<ProposalDto> {
    const res = await api.post<ProposalDto>('/governance/proposals', data);
    return res.data;
  },

  async getBallots(status?: 'ACTIVE' | 'CLOSED' | 'UPCOMING'): Promise<BallotDto[]> {
    const res = await api.get<BallotDto[]>('/governance/ballots', {
      params: { status },
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async castVote(ballotId: string, optionId: string): Promise<{ receiptHash: string }> {
    const res = await api.post<{ receiptHash: string }>(`/governance/ballots/${ballotId}/vote`, { optionId });
    return res.data;
  },

  async getResolutions(search?: string): Promise<ResolutionDto[]> {
    const res = await api.get<ResolutionDto[]>('/governance/resolutions', {
      params: { search },
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async getVaultDocuments(category?: string, search?: string): Promise<VaultDocumentDto[]> {
    const res = await api.get<VaultDocumentDto[]>('/governance/vault', {
      params: { category, search },
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async getElections(): Promise<ElectionDto[]> {
    const res = await api.get<any>('/governance/elections');
    const raw = res.data?.data ?? res.data;
    return Array.isArray(raw) ? raw : [];
  },

  async castElectionVote(
    electionId: string,
    votes: { position: MCPosition; candidateId: string }[],
  ): Promise<{ receiptHash: string }> {
    const res = await api.post<{ receiptHash: string }>(`/governance/elections/${electionId}/vote`, { votes });
    return res.data;
  },

  async getElectionPublicKey(electionId: number): Promise<{ electionId: number; modulusHex: string; publicExponentHex: string }> {
    const res = await api.get<any>(`/governance/elections/${electionId}/public-key`);
    return res.data?.data ?? res.data;
  },

  async requestBlindToken(electionId: number, flatId: number, blindedMessageHex: string): Promise<any> {
    const res = await api.post<any>(`/governance/elections/${electionId}/blind-token`, {
      flatId,
      blindedMessageHex,
    });
    return res.data?.data ?? res.data;
  },

  async castSecretBallot(
    electionId: number,
    nominationId: number,
    tokenHex: string,
    unblindedSignatureHex: string,
  ): Promise<{ accepted: boolean; receiptCode: string; ballotHash: string }> {
    const res = await api.post<any>(`/governance/elections/${electionId}/secret-ballot`, {
      nominationId,
      tokenHex,
      unblindedSignatureHex,
    });
    return res.data?.data ?? res.data;
  },

  async checkInAgm(
    meetingId: number,
    flatId: number,
    attendeeRole: 'OWNER' | 'CO_OWNER' | 'PROXY' = 'OWNER',
    attendanceMode: 'IN_PERSON_QR' | 'ONLINE_WS' = 'ONLINE_WS',
  ): Promise<any> {
    const res = await api.post<any>(`/governance/meetings/${meetingId}/checkin`, {
      flatId,
      attendeeRole,
      attendanceMode,
    });
    return res.data;
  },

  async registerAgmProxy(meetingId: number, flatId: number, proxyHolderUserId: number): Promise<any> {
    const res = await api.post<any>(`/governance/meetings/${meetingId}/register-proxy`, {
      flatId,
      proxyHolderUserId,
    });
    return res.data;
  },

  async revokeAgmProxy(meetingId: number, flatId: number): Promise<any> {
    const res = await api.post<any>(`/governance/meetings/${meetingId}/revoke-proxy`, { flatId });
    return res.data;
  },

  async openResolutionVoting(resolutionId: number, meetingId: number): Promise<any> {
    const res = await api.post<any>(`/governance/resolutions/${resolutionId}/open-voting`, { meetingId });
    return res.data;
  },

  async voteOnResolution(resolutionId: number, flatId: number, choice: 'FOR' | 'AGAINST' | 'ABSTAIN'): Promise<any> {
    const res = await api.post<any>(`/governance/resolutions/${resolutionId}/vote`, { flatId, choice });
    return res.data?.data ?? res.data;
  },

  async finalizeResolution(resolutionId: number): Promise<any> {
    const res = await api.post<any>(`/governance/resolutions/${resolutionId}/finalize`, {});
    return res.data?.data ?? res.data;
  },

  async getBylaws(communityId?: number): Promise<any> {
    const res = await api.get<any>('/governance/bylaws', { params: communityId ? { communityId } : undefined });
    return res.data?.data ?? res.data;
  },

  async updateBylaws(patch: Record<string, any>, communityId?: number): Promise<any> {
    const res = await api.put<any>('/governance/bylaws', patch, { params: communityId ? { communityId } : undefined });
    return res.data?.data ?? res.data;
  },

  async verifyVaultDocument(id: string | number): Promise<any> {
    const res = await api.get<any>(`/governance/vault/${id}/verify`);
    return res.data?.data ?? res.data;
  },

  async signoffApproval(id: number, decision: 'APPROVE' | 'REJECT', remarks?: string): Promise<any> {
    const res = await api.post<any>(`/governance/approvals/${id}/signoff`, { decision, remarks });
    return res.data?.data ?? res.data;
  },

  POSITION_LABELS,
};

