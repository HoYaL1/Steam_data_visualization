import { apiFetchFormData } from './client';
import type { LoginResponse, RegisterResponse, UserRole } from '../types';

// 用户登录 - 使用FormData与后端保持一致
export async function login(name: string, pass: string): Promise<LoginResponse> {
  const formData = new FormData();
  formData.append('name', name);
  formData.append('pass', pass);
  return apiFetchFormData<LoginResponse>('/user/login', formData);
}

// 用户注册
export async function register(
  name: string,
  pass: string,
  nickname: string,
  role?: UserRole,
  avatarFile?: File
): Promise<RegisterResponse> {
  const formData = new FormData();
  formData.append('name', name);
  formData.append('pass', pass);
  formData.append('nickname', nickname);
  if (role) {
    formData.append('role', role);
  }
  if (avatarFile) {
    formData.append('avatar_file', avatarFile);
  }
  return apiFetchFormData<RegisterResponse>('/user/register', formData);
}

// 修改密码
export async function modifyPassword(currentPass: string, newPass: string) {
  const formData = new FormData();
  formData.append('nickname', '');
  formData.append('currentPass', currentPass);
  formData.append('newPass', newPass);
  return apiFetchFormData<{ msg: string }>('/user/profile', formData);
}

// 上传头像
export async function uploadAvatar(file: File) {
  const formData = new FormData();
  formData.append('avatar', file);
  return apiFetchFormData<{ avatar: string; msg: string }>('/user/avatar', formData);
}
