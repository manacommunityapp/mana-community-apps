import api from './apiClient';

export interface GraphNodeDto {
  id: string;
  name: string;
  avatar?: string;
  type: 'PERSON' | 'GROUP' | 'TOPIC' | string;
  subtitle?: string;
  commonInterests?: string[];
  mutualConnections?: number;
  matchScore?: number;
  flat?: string;
  tower?: string;
  profession?: string;
  description?: string;
  availability?: string;
  isVerified?: boolean;
}

export interface DiscoverFeedResponse {
  recommendedNeighbors: GraphNodeDto[];
  interestClubs: GraphNodeDto[];
  trendingDiscussions: any[];
}

export const communityGraphService = {
  /**
   * Fetch personalized discover recommendations from graph service.
   */
  async getDiscoverFeed(): Promise<DiscoverFeedResponse> {
    try {
      const res = await api.get<DiscoverFeedResponse>('/community-graph/discover');
      if (res.data) {
        return {
          recommendedNeighbors: Array.isArray(res.data.recommendedNeighbors) ? res.data.recommendedNeighbors : [],
          interestClubs: Array.isArray(res.data.interestClubs) ? res.data.interestClubs : [],
          trendingDiscussions: Array.isArray(res.data.trendingDiscussions) ? res.data.trendingDiscussions : [],
        };
      }
    } catch {
      const res2 = await api.get<any>('/graph/discover');
      if (res2.data && res2.data.neighbors) {
        return {
          recommendedNeighbors: res2.data.neighbors.map((n: any) => ({
            id: String(n.id || n.userId),
            name: n.name || n.fullName || 'Neighbor',
            type: 'PERSON',
            subtitle: `${n.profession || 'Resident'} • Flat ${n.flatNumber || n.flatNo || ''}`,
            flat: n.flatNumber || n.flatNo,
            tower: n.tower,
            profession: n.profession,
            commonInterests: n.skills || n.interests || [],
            matchScore: n.matchScore ?? 0,
            isVerified: Boolean(n.isVerified),
          })),
          interestClubs: [],
          trendingDiscussions: [],
        };
      }
    }
    return { recommendedNeighbors: [], interestClubs: [], trendingDiscussions: [] };
  },

  /**
   * Send a neighbor connection request with optional intro message.
   */
  async connectWithNeighbor(targetUserId: string, message?: string): Promise<void> {
    try {
      await api.post(`/community-graph/connect/${targetUserId}`, { message });
    } catch {
      try {
        await api.post('/graph/relationships', {
          targetId: targetUserId,
          relationshipType: 'CONNECTED_TO',
          notes: message,
        });
      } catch {
        await api.post(`/graph/connect/${targetUserId}`, { message });
      }
    }
  },

  /**
   * Search community graph for neighbors by skill/keyword.
   */
  async searchCommunity(query: string): Promise<any> {
    try {
      const res1 = await api.get('/community-graph/discover/search', { params: { q: query } });
      if (res1.data) return res1.data;
    } catch {
      const res2 = await api.get('/graph/discover/search', { params: { q: query } });
      if (res2.data) return res2.data;
    }
    return { results: [], totalResults: 0 };
  },

  /**
   * Get trending skills & topics in the community.
   */
  async getTopSkills(): Promise<any[]> {
    try {
      const res1 = await api.get<any[]>('/community-graph/discover/skills');
      return Array.isArray(res1.data) ? res1.data : [];
    } catch {
      const res2 = await api.get<any[]>('/graph/discover/skills');
      return Array.isArray(res2.data) ? res2.data : [];
    }
  },
};
