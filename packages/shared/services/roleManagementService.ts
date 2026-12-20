import api from './apiClient';

export interface RoleDto {
  id: number;
  name: string;
  communityId?: number | null;
  permissions?: string[];
  userCount?: number;
}

export interface UserRoleSummary {
  id: number;
  fullName: string;
  email?: string;
  roles: string[];
  permissions?: string[];
}

export interface AssignRolesRequest {
  roles: string[];
}

export const roleManagementService = {
  async getRoles(): Promise<RoleDto[]> {
    const res = await api.get<RoleDto[]>('/roles');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getRoleDetails(): Promise<RoleDto[]> {
    const res = await api.get<RoleDto[]>('/roles/details');
    return Array.isArray(res.data) ? res.data : [];
  },

  async createRole(name: string): Promise<RoleDto> {
    const res = await api.post<RoleDto>('/roles', { name: name.trim().toUpperCase() });
    return res.data;
  },

  async getUsersByRole(roleName: string): Promise<UserRoleSummary[]> {
    try {
      const res = await api.get<UserRoleSummary[]>(`/roles/${roleName}/users`);
      return res.data ?? [];
    } catch {
      return [];
    }
  },

  async getUserRoles(userId: number): Promise<{ id: number; name: string }[]> {
    try {
      const res = await api.get<{ id: number; name: string }[]>(`/users/${userId}/roles`);
      return res.data ?? [];
    } catch {
      return [];
    }
  },

  async assignRoles(userId: number, roles: string[]): Promise<void> {
    await api.put(`/users/${userId}/role`, { roles });
  },
};

export default roleManagementService;
