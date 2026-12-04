import { apiFetch, apiFetchFormData } from './client';
import type { AdminUserListResponse, AdminUpdateRoleResponse } from '../types';

// 获取所有用户列表（仅管理员）
export async function getAllUsers(): Promise<AdminUserListResponse> {
  return apiFetch<AdminUserListResponse>('/api/admin/users');
}

// 修改用户角色（仅管理员）
export async function updateUserRole(userId: number, role: string): Promise<AdminUpdateRoleResponse> {
  const formData = new FormData();
  formData.append('role', role);
  return apiFetchFormData<AdminUpdateRoleResponse>(`/api/admin/users/${userId}/role`, formData, 'PUT');
}
