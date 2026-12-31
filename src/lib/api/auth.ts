import api from "@/lib/axios-client";
import type { SessionUser } from '@/lib/access';

interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  refreshToken: string;
  user: SessionUser;
}

export async function fetchSession(): Promise<SessionUser> {
  const { data } = await api.get<{ data: SessionUser }>('/auth/me');
  return data.data;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>('/auth/change-password', { currentPassword, newPassword });
  return data;
}

export async function loginAdmin(payload: LoginPayload): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>("/auth/login", payload);
  return data;
}

