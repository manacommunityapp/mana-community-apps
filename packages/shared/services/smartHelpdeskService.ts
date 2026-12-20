import api from './apiClient';

export interface TicketTimelineItem {
  id: string;
  action: string;
  note: string;
  author: string;
  timestamp: string;
}

export interface HelpdeskTicketDto {
  id: string;
  ticketNumber: string;
  category: 'PLUMBING' | 'ELECTRICAL' | 'CARPENTRY' | 'SECURITY' | 'LIFT' | 'OTHER';
  subCategory?: string;
  title: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'ON_HOLD' | 'RESOLVED' | 'CLOSED';
  /** Why the work is waiting, when the ticket is on hold. */
  holdReason?: string;
  reopened?: boolean;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  assignedTo?: string;
  assignedToId?: number;
  assignedPhone?: string;
  createdAt: string;
  mediaUrls?: string[];
  slaHours?: number;
  slaDeadline?: string;
  residentRating?: number;
  residentComment?: string;
  location?: string;
  locationArea?: string;
  closureOtp?: string;
  escalationLevel?: number;
  escalationNote?: string;
  timeline?: TicketTimelineItem[];
  preferredTimeSlot?: string;
  scheduledAt?: string;
}

export interface TicketCommentDto {
  id: string;
  ticketId: string;
  authorName: string;
  message: string;
  createdAt: string;
}

export interface SlaPolicyDto {
  id: string;
  category: string;
  priority: string;
  resolutionHours: number;
  firstResponseHours: number;
}

export interface WorkOrderDto {
  id: string;
  ticketId: string;
  vendorName: string;
  technicianName: string;
  status: string;
  scheduledAt: string;
  estimatedCost: number;
}

export const smartHelpdeskService = {
  /** Convert the backend's ticket DTO into the resident app's stable model. */
  normalizeTicket(raw: any): HelpdeskTicketDto {
    const category = String(raw?.category || 'OTHER').toUpperCase();
    const priority = String(raw?.priority || 'MEDIUM').toUpperCase();
    const status = String(raw?.status || 'OPEN').toUpperCase();
    let mediaUrls: string[] = [];
    if (Array.isArray(raw?.mediaUrls)) mediaUrls = raw.mediaUrls;
    else if (Array.isArray(raw?.attachments)) mediaUrls = raw.attachments;
    else if (typeof raw?.attachments === 'string' && raw.attachments.trim()) {
      try {
        const parsed = JSON.parse(raw.attachments);
        mediaUrls = Array.isArray(parsed) ? parsed : [raw.attachments];
      } catch {
        mediaUrls = raw.attachments.split(',').map((url: string) => url.trim()).filter(Boolean);
      }
    }
    const comments = Array.isArray(raw?.comments) ? raw.comments : [];
    const timeline = Array.isArray(raw?.timeline) ? raw.timeline : comments.map((comment: any) => ({
      id: String(comment.id), action: 'Comment', note: comment.message,
      author: comment.authorName || 'Resident', timestamp: comment.createdAt,
    }));
    const canonicalCategory = category === 'ELEVATOR' ? 'LIFT'
      : ['PARKING', 'NOISE', 'CLEANLINESS', 'GENERAL'].includes(category) ? 'OTHER'
        : category;
    const canonicalPriority = priority === 'CRITICAL' ? 'URGENT' : priority;
    return {
      id: String(raw?.id ?? ''),
      ticketNumber: raw?.ticketNumber || `TKT-${raw?.id ?? ''}`,
      category: canonicalCategory as HelpdeskTicketDto['category'],
      subCategory: raw?.subCategory,
      title: raw?.title || raw?.subject || 'Helpdesk request',
      description: raw?.description || '',
      status: (status === 'REJECTED' ? 'OPEN' : status) as HelpdeskTicketDto['status'],
      priority: canonicalPriority as HelpdeskTicketDto['priority'],
      assignedTo: raw?.assignedTo || raw?.assignedToName,
      assignedToId: raw?.assignedToId ?? undefined,
      holdReason: raw?.holdReason || undefined,
      reopened: Boolean(raw?.reopened),
      assignedPhone: raw?.assignedPhone || raw?.assignedToPhone || raw?.assigneePhone,
      createdAt: raw?.createdAt || '',
      mediaUrls,
      slaHours: raw?.slaHours,
      slaDeadline: raw?.slaDeadline || raw?.slaDueAt,
      residentRating: raw?.residentRating ?? raw?.satisfactionRating,
      residentComment: raw?.residentComment || raw?.feedbackRemarks,
      location: raw?.location,
      locationArea: raw?.locationArea,
      closureOtp: raw?.closureOtp || raw?.completionOtp,
      escalationLevel: raw?.escalationLevel ?? (raw?.isEscalated ? 1 : 0),
      escalationNote: raw?.escalationNote || raw?.adminRemarks,
      timeline,
      preferredTimeSlot: raw?.preferredTimeSlot,
      scheduledAt: raw?.scheduledAt,
    };
  },

  /** Residents must use the owner-scoped endpoint; the community list is admin-only. */
  async getTickets(status?: string): Promise<HelpdeskTicketDto[]> {
    const first = await api.get<any>('/helpdesk/my', { params: { page: 0, size: 100 } });
    const all = [...(Array.isArray(first.data) ? first.data : first.data?.content || [])];
    const totalPages = Number(first.data?.totalPages || 1);
    for (let page = 1; page < totalPages; page += 1) {
      const next = await api.get<any>('/helpdesk/my', { params: { page, size: 100 } });
      all.push(...(Array.isArray(next.data) ? next.data : next.data?.content || []));
    }
    const tickets = all.map((ticket: any) => this.normalizeTicket(ticket));
    return status && status !== 'ALL' ? tickets.filter((ticket) => ticket.status === status) : tickets;
  },

  async getCommunityTickets(status?: string): Promise<HelpdeskTicketDto[]> {
    const first = await api.get<any>('/helpdesk', { params: { status, page: 0, size: 100 } });
    const all = [...(Array.isArray(first.data) ? first.data : first.data?.content || [])];
    const totalPages = Number(first.data?.totalPages || 1);
    for (let page = 1; page < totalPages; page += 1) {
      const next = await api.get<any>('/helpdesk', { params: { status, page, size: 100 } });
      all.push(...(Array.isArray(next.data) ? next.data : next.data?.content || []));
    }
    return all.map((ticket: any) => this.normalizeTicket(ticket));
  },

  async assignTicket(ticketId: string, assigneeId: number): Promise<HelpdeskTicketDto> {
    const res = await api.patch<any>(`/helpdesk/${ticketId}/assign`, null, { params: { assigneeId } });
    return this.normalizeTicket(res.data);
  },

  async resolveTicket(ticketId: string, resolutionNotes: string, resolutionProofUrl: string, resolutionCode: string): Promise<HelpdeskTicketDto> {
    const res = await api.post<any>(`/helpdesk/${ticketId}/resolve`, {
      notes: resolutionNotes, proofAttachmentUrl: resolutionProofUrl, resolutionCode,
    });
    return this.normalizeTicket(res.data);
  },

  /** 2. Create new service ticket */
  async createTicket(payload: {
    category: string;
    subCategory?: string;
    title: string;
    description: string;
    priority?: string;
    locationArea?: string;
    mediaUrls?: string[];
    preferredTimeSlot?: string;
  }): Promise<HelpdeskTicketDto> {
    try {
      const categoryMap: Record<string, string> = { LIFT: 'ELEVATOR', OTHER: 'GENERAL' };
      const priorityMap: Record<string, string> = { URGENT: 'CRITICAL' };
      const res = await api.post<any>('/helpdesk', {
        subject: payload.title,
        description: payload.description,
        category: categoryMap[payload.category] || payload.category,
        priority: priorityMap[payload.priority || 'MEDIUM'] || payload.priority,
        attachments: payload.mediaUrls?.length ? JSON.stringify(payload.mediaUrls) : undefined,
        preferredTimeSlot: payload.preferredTimeSlot,
        locationArea: payload.locationArea,
        subCategory: payload.subCategory,
      });
      return this.normalizeTicket(res.data);
    } catch (error) {
      throw error;
    }
  },

  /** 3. Get single ticket details */
  async getTicket(id: string): Promise<HelpdeskTicketDto> {
    const res = await api.get<any>(`/helpdesk/${id}`);
    return this.normalizeTicket(res.data);
  },

  /** 4. Update ticket status */
  async updateTicketStatus(id: string, status: string, notes?: string): Promise<HelpdeskTicketDto> {
    const res = await api.patch<any>(`/helpdesk/${id}/status`, { status, remarks: notes });
    return this.normalizeTicket(res.data);
  },

  async scheduleTicket(id: string, scheduledAt: string): Promise<HelpdeskTicketDto> {
    const res = await api.patch<any>(`/helpdesk/${id}/schedule`, { scheduledAt });
    return this.normalizeTicket(res.data);
  },

  /** 5. Submit resident rating and feedback */
  async submitFeedback(ticketId: string, rating: number, comments?: string, closureOtp?: string): Promise<boolean> {
    const { data } = await api.post<any>(`/helpdesk/${ticketId}/feedback`, {
      satisfactionRating: rating, feedbackRemarks: comments, signOffConfirmed: true, closureOtp,
    });
    return !!data?.residentSignoff;
  },


  /** 6. Add contextual discussion comment */
  async addComment(ticketId: string, message: string): Promise<TicketCommentDto> {
    const res = await api.post<any>(`/helpdesk/${ticketId}/comments`, { message });
    const last = (res.data?.comments || []).at(-1);
    return {
      id: String(last?.id || Date.now()), ticketId,
      authorName: last?.authorName || 'You', message: last?.message || message,
      createdAt: last?.createdAt || new Date().toISOString(),
    };
  },

  /** 7. Get ticket comments */
  async getComments(ticketId: string): Promise<TicketCommentDto[]> {
    const res = await api.get<any>(`/helpdesk/${ticketId}`);
    return (res.data?.comments || []).map((comment: any) => ({
      id: String(comment.id), ticketId, authorName: comment.authorName || 'Resident',
      message: comment.message, createdAt: comment.createdAt,
    }));
  },

  /** 8. Get SLA Policies */
  async getSlaPolicies(): Promise<SlaPolicyDto[]> {
    const res = await api.get<any>('/helpdesk/sla-policies');
    return (Array.isArray(res.data) ? res.data : []).map((policy: any) => ({
      id: String(policy.id ?? `${policy.category}-${policy.priority}`), category: policy.category,
      priority: policy.priority, resolutionHours: policy.resolutionHours ?? policy.resolutionTimeHours ?? policy.resolution_hours ?? 0,
      firstResponseHours: policy.firstResponseHours ?? policy.first_response_hours ?? 0,
    }));
  },

  /** 9. Get Work Orders */
  async getWorkOrders(): Promise<WorkOrderDto[]> {
    const res = await api.get<any>('/helpdesk/work-orders');
    const list = Array.isArray(res.data) ? res.data : res.data?.content || [];
    return list.map((workOrder: any) => ({
      id: String(workOrder.id), ticketId: String(workOrder.ticketId ?? workOrder.ticket?.id ?? ''),
      vendorName: workOrder.vendorName || '', technicianName: workOrder.technicianName || workOrder.assignedToName || '',
      status: workOrder.status || '', scheduledAt: workOrder.scheduledAt || '', estimatedCost: Number(workOrder.estimatedCost || 0),
    }));
  },

  /** 10. Get Helpdesk Dashboard Analytics */
  async getDashboardSummary(): Promise<any> {
    const res = await api.get<any>('/helpdesk/dashboard/resident');
    return res.data;
  },

  /** 11. Reopen a resolved or closed ticket via status update */
  async reopenTicket(ticketId: string, reason?: string): Promise<HelpdeskTicketDto> {
    const res = await api.post<any>(`/helpdesk/${ticketId}/reopen`, { reason: reason || 'Issue not resolved.' });
    return this.normalizeTicket(res.data);
  },
};
