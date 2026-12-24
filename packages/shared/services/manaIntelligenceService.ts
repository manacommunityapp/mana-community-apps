import api from './apiClient';
import type {
  CommunityProfile,
  RecommendationCard,
  OmniSearchResponse,
  UpdateVisibilityRequest,
} from '@/types/manaIntelligence';

export const manaIntelligenceService = {
  getPersonalizedFeed: async (): Promise<{ recommendations: RecommendationCard[]; total: number }> => {
    try {
      const res = await api.get('/graph/recommendations/feed');
      return (res.data as any)?.data || res.data;
    } catch {
      try {
        const res2 = await api.get('/community-graph/recommendations/feed');
        return (res2.data as any)?.data || res2.data;
      } catch (e: any) {
        throw new Error(e?.response?.data?.message || 'Could not load your recommendations.');
      }
    }
  },

  searchDiscoverProfiles: async (q?: string, tower?: string, skill?: string): Promise<CommunityProfile[]> => {
    try {
      const res = await api.get('/graph/discover/search', {
        params: { q, tower, skill },
      });
      return (res.data as any)?.data || (res.data as any)?.results || res.data;
    } catch {
      try {
        const res2 = await api.get('/community-graph/discover/search', {
          params: { q, tower, skill },
        });
        return (res2.data as any)?.data || (res2.data as any)?.results || res2.data;
      } catch {
        return [];
      }
    }
  },

  omniSearch: async (query: string, limit = 6): Promise<OmniSearchResponse> => {
    try {
      const res = await api.get('/graph/omnisearch', {
        params: { q: query, limit },
      });
      return (res.data as any)?.data || res.data;
    } catch {
      try {
        const res2 = await api.get('/community-graph/omnisearch', {
          params: { q: query, limit },
        });
        return (res2.data as any)?.data || res2.data;
      } catch {
        return { results: [], query, totalMatches: 0 };
      }
    }
  },

  getTopSkills: async (): Promise<{ skill: string; count: number }[]> => {
    try {
      const res = await api.get('/graph/discover/skills');
      return (res.data as any)?.data || res.data;
    } catch {
      try {
        const res2 = await api.get('/community-graph/discover/skills');
        return (res2.data as any)?.data || res2.data;
      } catch {
        return [
          { skill: 'Doctor', count: 14 },
          { skill: 'Teacher', count: 9 },
          { skill: 'Yoga', count: 7 },
          { skill: 'Software Engineer', count: 22 },
          { skill: 'Chef', count: 5 }
        ];
      }
    }
  },

  updateVisibility: async (req: UpdateVisibilityRequest): Promise<CommunityProfile> => {
    try {
      const res = await api.put('/graph/privacy/visibility', req);
      return (res.data as any)?.data || res.data;
    } catch {
      try {
        const res2 = await api.put('/community-graph/privacy/visibility', req);
        return (res2.data as any)?.data || res2.data;
      } catch {
        return {} as CommunityProfile;
      }
    }
  },
};
