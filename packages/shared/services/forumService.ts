import api from './apiClient';

export interface ForumPostDto {
  id: number;
  title: string;
  category?: string;
  authorId: number;
  authorName: string;
  commentCount: number;
  likeCount: number;
  isPinned: boolean;
  isClosed: boolean;
  isOwn: boolean;
  createdAt?: string;
  updatedAt?: string;
  preview?: string;
  content?: string;
  comments?: ForumCommentDto[];
}

export interface ForumCommentDto {
  id: number;
  content: string;
  authorId: number;
  authorName: string;
  likeCount: number;
  isOwn: boolean;
  createdAt?: string;
}

export interface CreatePostRequest {
  title: string;
  content: string;
  category?: string;
}

export interface PageResponse<T> {
  content: T[];
  totalPages: number;
  totalElements: number;
  number: number;
  size: number;
}

export const FORUM_CATEGORIES = [
  { code: 'ALL',          label: 'All Posts',     icon: 'grid-outline' as const,          color: '#6366F1' },
  { code: 'ANNOUNCEMENT', label: 'Announcements', icon: 'megaphone-outline' as const,     color: '#7C3AED' },
  { code: 'MAINTENANCE',  label: 'Maintenance',   icon: 'construct-outline' as const,     color: '#D97706' },
  { code: 'EVENTS',       label: 'Events',        icon: 'calendar-outline' as const,      color: '#059669' },
  { code: 'CLASSIFIEDS',  label: 'Classifieds',   icon: 'pricetag-outline' as const,      color: '#2563EB' },
  { code: 'COMPLAINT',    label: 'Complaints',    icon: 'warning-outline' as const,       color: '#DC2626' },
  { code: 'DISCUSSION',   label: 'Discussion',    icon: 'chatbubbles-outline' as const,   color: '#0891B2' },
];

export const forumService = {
  async getPosts(params?: { category?: string; search?: string; page?: number }): Promise<PageResponse<ForumPostDto>> {
    const res = await api.get<PageResponse<ForumPostDto>>('/forum/posts', { params });
    return res.data ?? { content: [], totalPages: 0, totalElements: 0, number: params?.page ?? 0, size: 20 };
  },

  async getPost(id: number): Promise<ForumPostDto | null> {
    const res = await api.get<ForumPostDto>(`/forum/posts/${id}`);
    return res.data ?? null;
  },

  async createPost(data: CreatePostRequest): Promise<ForumPostDto> {
    try {
      const res = await api.post<ForumPostDto>('/forum/posts', data);
      return res.data;
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to create post. Please try again.');
    }
  },

  async deletePost(id: number): Promise<void> {
    await api.delete(`/forum/posts/${id}`);
  },

  async getComments(postId: number): Promise<ForumCommentDto[]> {
    try {
      const res = await api.get<ForumCommentDto[]>(`/forum/posts/${postId}/comments`);
      return res.data ?? [];
    } catch {
      return [];
    }
  },

  async addComment(postId: number, content: string): Promise<ForumCommentDto> {
    try {
      const res = await api.post<ForumCommentDto>(`/forum/posts/${postId}/comments`, { content });
      return res.data;
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to post comment.');
    }
  },

  async deleteComment(id: number): Promise<void> {
    await api.delete(`/forum/comments/${id}`);
  },
};
