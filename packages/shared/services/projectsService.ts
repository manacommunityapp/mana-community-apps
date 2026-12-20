import api from './apiClient';
import type {
  CommunityProjectDto,
  ProjectMetricsDto,
  CreateProjectDto,
  ProjectMilestoneDto,
  ProjectExpenseDto,
  ProjectLifecycleStatus,
} from '@/types/projects';

export type {
  CommunityProjectDto,
  ProjectMetricsDto,
  CreateProjectDto,
  ProjectMilestoneDto,
  ProjectExpenseDto,
  ProjectLifecycleStatus,
};

// ─── In-Memory Fallback Data ─────────────────────────────────────────────────

// ─── Service Methods ──────────────────────────────────────────────────────────

export async function getProjects(): Promise<CommunityProjectDto[]> {
  const res = await api.get<CommunityProjectDto[]>('/projects');
  return res.data ?? [];
}

export async function getProjectById(id: string): Promise<CommunityProjectDto | null> {
  const res = await api.get<CommunityProjectDto>('/projects/' + id);
  return res.data ?? null;
}

export async function getProjectMetrics(): Promise<ProjectMetricsDto> {
  const res = await api.get<ProjectMetricsDto>('/projects/metrics');
  return res.data;
}

export async function advanceProjectStage(projectId: string): Promise<CommunityProjectDto | null> {
  try {
    const res = await api.post<CommunityProjectDto>('/projects/' + projectId + '/advance');
    return res.data;
  } catch (err: any) {
    throw new Error(err?.message || 'Failed to advance project stage.');
  }
}

export async function createProjectFromGovernanceResolution(
  resolutionId: string,
  proposalId: string,
  details: CreateProjectDto
): Promise<CommunityProjectDto> {
  try {
    const res = await api.post<CommunityProjectDto>('/projects/from-resolution', { resolutionId, proposalId, ...details });
    return res.data;
  } catch (err: any) {
    throw new Error(err?.message || 'Failed to create project.');
  }
}

export async function addProjectExpense(
  projectId: string,
  expense: Omit<ProjectExpenseDto, 'id'>
): Promise<ProjectExpenseDto> {
  try {
    const res = await api.post<ProjectExpenseDto>('/projects/' + projectId + '/expenses', expense);
    return res.data;
  } catch (err: any) {
    throw new Error(err?.message || 'Failed to add expense.');
  }
}

export async function addProjectMilestone(
  projectId: string,
  milestone: Omit<ProjectMilestoneDto, 'id'>
): Promise<ProjectMilestoneDto> {
  try {
    const res = await api.post<ProjectMilestoneDto>('/projects/' + projectId + '/milestones', milestone);
    return res.data;
  } catch (err: any) {
    throw new Error(err?.message || 'Failed to add milestone.');
  }
}

export function computeProjectCompletion(milestones: ProjectMilestoneDto[]): number {
  if (!milestones.length) return 0;
  const total = milestones.reduce((s, m) => s + m.progressPercent, 0);
  return Math.round(total / milestones.length);
}

export type { ProjectMetricsDto as ProjectMetrics };