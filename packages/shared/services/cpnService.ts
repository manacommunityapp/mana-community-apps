import api from './apiClient';
import type {
  ProfessionalProfileDto,
  CPNPostDto,
  JobPostingDto,
  MentorshipSessionDto,
  AICareerFeedbackDto,
} from '@/types/cpn';

/**
 * The CPN server wraps every reply as { success, data, message }. Read the payload, and never invent
 * data or report success the server did not give: errors reach the screen.
 */
function payload<T>(body: any): T {
  return (body && typeof body === 'object' && 'data' in body && 'success' in body ? body.data : body) as T;
}

const list = (body: any): any[] => {
  const d = payload<any>(body);
  return Array.isArray(d) ? d : [];
};

const splitFlat = (label?: string | null): { tower: string; flat: string } => {
  const s = (label ?? '').trim();
  const i = s.indexOf('-');
  return i > 0 ? { tower: s.slice(0, i), flat: s.slice(i + 1) } : { tower: '', flat: s };
};

const skills = (raw: unknown): string[] =>
  Array.isArray(raw) ? raw.map(String) : String(raw ?? '').split(',').map((t) => t.trim()).filter(Boolean);

export function toProfile(p: any): ProfessionalProfileDto {
  const { tower, flat } = splitFlat(p?.flatLabel);
  return {
    id: String(p?.id ?? ''),
    name: p?.fullName ?? '',
    headline: p?.headline ?? '',
    company: p?.company ?? '',
    industry: p?.domain ?? '',
    experienceYears: Number(p?.yearsExperience ?? 0),
    tower,
    flatNumber: flat,
    skills: skills(p?.skills),
    isAvailableForMentorship: !!p?.mentorshipAvailable,
    isHiringOrReferring: !!p?.openToReferrals,
    connectionsCount: 0,
    isVerified: Number(p?.verifiedTenureMonths ?? 0) > 0,
    isDiscoverable: p?.active !== false,
    showPhone: false,
    showEmail: false,
    allowDirectMessages: false,
  } as ProfessionalProfileDto;
}

export function toJob(j: any): JobPostingDto {
  const type = String(j?.jobType ?? 'FULL_TIME').toUpperCase();
  return {
    id: String(j?.id ?? ''),
    title: j?.title ?? '',
    company: j?.company ?? '',
    location: j?.location ?? '',
    jobType: (['FULL_TIME', 'CONTRACT', 'INTERNSHIP', 'REMOTE'].includes(type) ? type : 'FULL_TIME') as JobPostingDto['jobType'],
    salaryRange: '',
    experienceRequired: '',
    postedByResident: j?.postedByName ?? '',
    postedByTower: '',
    isDirectReferral: true,
    postedDate: j?.createdAt ?? '',
    description: j?.description ?? '',
    skillsRequired: j?.domain ? [j.domain] : [],
  };
}

export function toMentor(p: any): MentorshipSessionDto {
  return {
    id: String(p?.id ?? ''),
    mentorName: p?.fullName ?? '',
    mentorHeadline: p?.headline ?? '',
    mentorCompany: p?.company ?? '',
    domain: p?.domain ?? '',
    sessionDuration: '',
    availableSlots: [],
    rating: 0,
    totalMenteesHelped: 0,
    topics: skills(p?.skills),
  };
}

export function toPost(p: any): CPNPostDto & { mine?: boolean } {
  return {
    id: String(p?.id ?? ''),
    authorName: p?.authorName ?? '',
    authorHeadline: p?.authorHeadline ?? '',
    authorTower: p?.authorTower ?? '',
    authorFlat: p?.authorFlat ?? '',
    timeAgo: p?.timeAgo ?? '',
    type: (p?.type ?? 'GENERAL') as CPNPostDto['type'],
    content: p?.content ?? '',
    hashtags: Array.isArray(p?.hashtags) ? p.hashtags : [],
    reactionsCount: Number(p?.reactionsCount ?? 0),
    commentsCount: Number(p?.commentsCount ?? 0),
    hasUserLiked: !!p?.hasUserLiked,
    mine: !!p?.mine,
  };
}

const message = (e: any, fallback: string) => new Error(e?.response?.data?.message || fallback);

export const cpnService = {
  async getDirectory(domain?: string): Promise<ProfessionalProfileDto[]> {
    const res = await api.get<any>('/cpn/directory', { params: { domain } });
    return list(res.data).map(toProfile);
  },

  /** Null when you have not set up a professional profile yet. */
  async getMyProfile(): Promise<ProfessionalProfileDto | null> {
    const res = await api.get<any>('/cpn/profile/me');
    const p = payload<any>(res.data);
    return p ? toProfile(p) : null;
  },

  async updateProfile(changes: Partial<ProfessionalProfileDto>): Promise<ProfessionalProfileDto> {
    try {
      const res = await api.put<any>('/cpn/profile/me', {
        headline: changes.headline,
        company: changes.company,
        domain: changes.industry,
        skills: changes.skills ? changes.skills.join(',') : undefined,
        yearsExperience: changes.experienceYears,
        mentorshipAvailable: changes.isAvailableForMentorship,
        openToReferrals: changes.isHiringOrReferring,
      });
      return toProfile(payload(res.data));
    } catch (e) {
      throw message(e, 'Your profile was not saved.');
    }
  },

  async getFeed(): Promise<(CPNPostDto & { mine?: boolean })[]> {
    const res = await api.get<any>('/cpn/feed');
    return list(res.data).map(toPost);
  },

  async createPost(post: { type: CPNPostDto['type']; content: string; hashtags?: string[] }): Promise<CPNPostDto> {
    try {
      const res = await api.post<any>('/cpn/feed', post);
      return toPost(payload(res.data));
    } catch (e) {
      throw message(e, 'Your post was not shared.');
    }
  },

  async deletePost(postId: string): Promise<void> {
    try {
      await api.delete(`/cpn/feed/${postId}`);
    } catch (e) {
      throw message(e, 'The post was not removed.');
    }
  },

  /** Resolves to whether you now like the post. */
  async toggleLikePost(postId: string): Promise<boolean> {
    const res = await api.post<any>(`/cpn/feed/${postId}/like`);
    return !!payload<any>(res.data)?.liked;
  },

  async getJobs(): Promise<JobPostingDto[]> {
    const res = await api.get<any>('/cpn/jobs');
    return list(res.data).map(toJob);
  },

  async requestReferral(jobId: string): Promise<void> {
    try {
      await api.post(`/cpn/jobs/${jobId}/referral`);
    } catch (e) {
      throw message(e, 'The referral request was not sent.');
    }
  },

  async getMentors(): Promise<MentorshipSessionDto[]> {
    const res = await api.get<any>('/cpn/mentors');
    return list(res.data).map(toMentor);
  },

  async bookMentorship(mentorId: string, slot: string, topic = 'Career guidance'): Promise<void> {
    try {
      await api.post(`/cpn/mentors/${mentorId}/book`, { preferredSlot: slot, topic });
    } catch (e) {
      throw message(e, 'The mentorship request was not sent.');
    }
  },

  /** Built from your own profile and your society's network; nothing is filled in when it cannot load. */
  async getAICareerCoach(): Promise<AICareerFeedbackDto | null> {
    const res = await api.get<any>('/cpn/ai-coach');
    const c = payload<any>(res.data);
    if (!c) return null;
    return {
      id: String(c.userId ?? 'coach'),
      summary: c.summary ?? '',
      strengths: [
        `${c.openReferralsInNetwork ?? 0} open referrals in your network`,
        `${c.matchingMentorsInNetwork ?? 0} mentors match your field`,
      ],
      recommendedImprovements: Array.isArray(c.recommendations) ? c.recommendations : [],
      suggestedCommunityMentors: [],
    };
  },
};
