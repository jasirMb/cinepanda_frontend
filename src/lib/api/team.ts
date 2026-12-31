import api from '@/lib/axios-client';
import type { AccessModule, SessionUser } from '@/lib/access';

export interface TeamAccount extends SessionUser {
  isActive: boolean;
  createdAt: string;
}
export interface TeamAccountPayload {
  name: string;
  email: string;
  role: 'ADMIN' | 'MEMBER';
  permissions: AccessModule[];
  staffId?: string | null;
  password?: string;
  isActive?: boolean;
}
export async function fetchTeam(): Promise<TeamAccount[]> {
  const { data } = await api.get<{ data: TeamAccount[] }>('/team'); return data.data;
}
export async function createTeamAccount(payload: TeamAccountPayload) {
  const { data } = await api.post('/team', payload); return data.data as TeamAccount;
}
export async function updateTeamAccount(id: string, payload: Partial<TeamAccountPayload>) {
  const { data } = await api.patch(`/team/${id}`, payload); return data.data as TeamAccount;
}
export async function resetTeamPassword(id: string, password: string) {
  await api.post(`/team/${id}/reset-password`, { password });
}
