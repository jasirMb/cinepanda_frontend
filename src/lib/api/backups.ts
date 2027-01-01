import api from '@/lib/axios-client';

export interface BackupSchedule {
  enabled: boolean;
  frequency: 'daily' | 'weekly' | 'monthly';
  time: string;
  weekday: number;
  dayOfMonth: number;
  nextRunAt?: string | null;
  retryAt?: string | null;
}
export interface BackupRun {
  id: string;
  trigger: 'manual' | 'scheduled';
  status: 'running' | 'completed' | 'failed';
  startedAt: string;
  completedAt?: string;
  size?: number;
  sha256?: string;
  counts?: Record<string, number>;
  consistentSnapshot?: boolean;
  error?: string;
}
export interface BackupState {
  settings: BackupSchedule;
  storage: { ready: boolean; message: string };
  history: BackupRun[];
  lastSuccess: BackupRun | null;
}
export interface CloudBackup { id: string; size: number; modifiedAt?: string }
export async function fetchBackups(): Promise<BackupState> { return (await api.get('/backups')).data.data; }
export async function saveBackupSchedule(payload: BackupSchedule) { return (await api.put('/backups/schedule', payload)).data.data; }
export async function runBackup(): Promise<BackupRun> { return (await api.post('/backups/run')).data.data; }
export async function listCloudBackups(continuation?: string): Promise<{ backups: CloudBackup[]; continuation?: string }> {
  return (await api.get('/backups/cloud', { params: { continuation } })).data.data;
}
export async function downloadBackup(id: string) {
  const { data } = await api.get(`/backups/${id}/download`, { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const link = document.createElement('a'); link.href = url; link.download = `cinepanda-${id}.cpbackup`;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
