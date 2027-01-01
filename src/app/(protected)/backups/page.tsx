"use client";

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, RefreshCw, DatabaseBackup } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { fetchBackups, runBackup, saveBackupSchedule, downloadBackup, listCloudBackups, BackupSchedule, CloudBackup } from '@/lib/api/backups';

const panel = 'rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900';
const select = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950';
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function date(value?: string | null) {
  return value ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) + ' IST' : '—';
}
function size(bytes?: number) {
  if (bytes === undefined) return '—';
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function errorMessage(error: any) { return error?.response?.data?.error || 'Unable to complete this action. Please retry.'; }

function ScheduleForm({ initial, ready }: { initial: BackupSchedule; ready: boolean }) {
  const [form, setForm] = useState<BackupSchedule>(initial);
  const client = useQueryClient();
  const save = useMutation({ mutationFn: () => saveBackupSchedule(form), onSuccess: () => {
    void client.invalidateQueries({ queryKey: ['backups'] }); toast.success(form.enabled ? 'Backup schedule saved' : 'Automatic backups paused');
  }, onError: (e) => toast.error(errorMessage(e)) });
  return <form className={panel + ' space-y-4'} onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Automatic backups</h2><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />Enable schedule</label></div>
    <fieldset disabled={save.isPending} className="grid gap-4 sm:grid-cols-3">
      <label className="space-y-1 text-sm"><span>Frequency</span><select className={select} value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value as BackupSchedule['frequency'] })}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
      <label className="space-y-1 text-sm"><span>Time (IST)</span><Input type="time" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></label>
      {form.frequency === 'weekly' && <label className="space-y-1 text-sm"><span>Day of week</span><select className={select} value={form.weekday} onChange={(e) => setForm({ ...form, weekday: Number(e.target.value) })}>{weekdays.map((day, i) => <option value={i} key={day}>{day}</option>)}</select></label>}
      {form.frequency === 'monthly' && <label className="space-y-1 text-sm"><span>Day of month</span><Input type="number" min={1} max={31} required value={form.dayOfMonth} onChange={(e) => setForm({ ...form, dayOfMonth: Number(e.target.value) })} /></label>}
    </fieldset>
    {form.frequency === 'monthly' && <p className="text-xs text-slate-500">For shorter months, a date such as the 31st runs on that month’s last day.</p>}
    <p className="text-sm text-slate-500">Backups run while the backend is online. After downtime, an overdue backup runs when the server reconnects. Failed scheduled backups retry after 15 minutes.</p>
    <Button type="submit" disabled={save.isPending || (form.enabled && !ready)}>{save.isPending ? 'Saving…' : 'Save schedule'}</Button>
  </form>;
}

export default function BackupsPage() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['backups'], queryFn: fetchBackups, refetchInterval: 10_000 });
  const [downloading, setDownloading] = useState<string | null>(null);
  const [cloud, setCloud] = useState<CloudBackup[]>([]);
  const [cloudOpened, setCloudOpened] = useState(false);
  const [continuation, setContinuation] = useState<string | undefined>();
  const start = useMutation({ mutationFn: runBackup, onSuccess: () => { void client.invalidateQueries({ queryKey: ['backups'] }); toast.success('Backup started. Its status will update here.'); }, onError: (e) => toast.error(errorMessage(e)) });
  const discover = useMutation({ mutationFn: (next?: string) => listCloudBackups(next), onSuccess: (data, next) => {
    setCloud((previous) => next ? [...previous, ...data.backups].filter((item, i, all) => all.findIndex((b) => b.id === item.id) === i) : data.backups);
    setCloudOpened(true); setContinuation(data.continuation);
  }, onError: (e) => toast.error(errorMessage(e)) });
  async function download(id: string) {
    setDownloading(id);
    try { await downloadBackup(id); } catch { toast.error('Unable to download the backup. Check cloud storage access and retry.'); } finally { setDownloading(null); }
  }
  if (query.isPending) return <p className="p-5 text-sm text-slate-500" role="status">Loading backups…</p>;
  if (query.isError) return <div className={panel}><p role="alert">Unable to load backups.</p><Button className="mt-3" variant="outline" onClick={() => void query.refetch()}>Try again</Button></div>;
  const { settings, storage, history, lastSuccess } = query.data;
  const running = history.some((run) => run.status === 'running');
  const latest = history[0];
  const overdue = settings.enabled && settings.nextRunAt && Date.now() - new Date(settings.nextRunAt).getTime() > 5 * 60_000;
  return <div className="mx-auto max-w-6xl space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-xl font-semibold">Backups</h1><p className="mt-1 text-sm text-slate-500">Protect leads, customers, ledger and their related records with encrypted cloud copies.</p></div><Button onClick={() => start.mutate()} disabled={!storage.ready || running || start.isPending}><DatabaseBackup className="h-4 w-4" />{running || start.isPending ? 'Backup running…' : 'Back up now'}</Button></div>
    {!storage.ready && <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"><strong>Backup setup required.</strong> {storage.message} Ask your server administrator to complete setup before enabling automatic backups.</div>}
    {latest?.status === 'failed' && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-200"><strong>The last backup failed.</strong> {latest.error} {settings.retryAt ? `Scheduled retry: ${date(settings.retryAt)}.` : 'Use Back up now to retry.'}</div>}
    {overdue && !running && <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">The scheduled backup is overdue. Check that the backend is running and cloud storage is available.</p>}
    <div className="grid gap-4 sm:grid-cols-3"><div className={panel}><p className="text-xs text-slate-500">Last successful backup</p><p className="mt-2 text-sm font-medium">{lastSuccess ? date(lastSuccess.completedAt) : 'No successful backup yet'}</p></div><div className={panel}><p className="text-xs text-slate-500">Next scheduled backup</p><p className="mt-2 text-sm font-medium">{settings.enabled ? date(settings.retryAt || settings.nextRunAt) : 'Schedule is off'}</p></div><div className={panel}><p className="text-xs text-slate-500">Cloud storage</p><p className="mt-2 text-sm font-medium">{storage.ready ? 'Encrypted · no automatic deletion' : 'Setup incomplete'}</p></div></div>
    <ScheduleForm key={[settings.enabled, settings.frequency, settings.time, settings.weekday, settings.dayOfMonth].join(':')} initial={settings} ready={storage.ready} />
    <section className={panel}>
      <div className="mb-4 flex items-center justify-between gap-2"><h2 className="font-semibold">Backup history</h2><Button variant="ghost" size="sm" onClick={() => void query.refetch()} disabled={query.isFetching}><RefreshCw className="h-4 w-4" />Refresh</Button></div>
      {history.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Create your first backup with Back up now.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800"><tr><th className="px-2 py-3">Started (IST)</th><th className="px-2 py-3">Type</th><th className="px-2 py-3">Status</th><th className="px-2 py-3">Records</th><th className="px-2 py-3">Size</th><th className="px-2 py-3">Download</th></tr></thead><tbody>{history.map((run) => <tr key={run.id} className="border-b border-slate-100 align-top last:border-0 dark:border-slate-800"><td className="whitespace-nowrap px-2 py-3">{date(run.startedAt)}</td><td className="px-2 py-3 capitalize">{run.trigger}</td><td className="px-2 py-3"><span className={run.status === 'failed' ? 'text-red-600' : run.status === 'completed' ? 'text-emerald-600' : 'text-amber-600'}>{run.status === 'completed' ? 'Completed' : run.status === 'failed' ? 'Failed' : 'Running'}</span>{run.error && <p className="mt-1 max-w-xs text-slate-500">{run.error}</p>}{run.consistentSnapshot === false && <p className="mt-1 max-w-xs text-xs text-amber-700">Live export: standalone database. Use a replica set for a consistent snapshot.</p>}</td><td className="px-2 py-3">{run.counts ? <><p>{run.counts.leads || 0} leads · {run.counts.customers || 0} customers</p><p className="text-xs text-slate-500">{run.counts.ledgerentries || 0} ledger entries · {Object.values(run.counts).reduce((sum, n) => sum + n, 0)} total records</p></> : '—'}</td><td className="whitespace-nowrap px-2 py-3">{size(run.size)}</td><td className="px-2 py-3">{run.status === 'completed' && <Button variant="outline" size="sm" disabled={!!downloading} onClick={() => void download(run.id)}><Download className="h-4 w-4" />{downloading === run.id ? 'Downloading…' : 'Download'}</Button>}</td></tr>)}</tbody></table></div>}
      <p className="mt-3 text-xs text-slate-500">Latest 50 attempts. Older files remain in cloud storage. Downloads are encrypted recovery files.</p>
    </section>
    <section className={panel + ' space-y-3'}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Find cloud backups</h2><p className="mt-1 text-sm text-slate-500">Find saved files even if database backup history has been lost.</p></div><Button variant="outline" disabled={!storage.ready || discover.isPending} onClick={() => discover.mutate(undefined)}>{discover.isPending ? 'Loading…' : 'List cloud backups'}</Button></div>
      {cloudOpened && (cloud.length ? <ul className="divide-y divide-slate-200 dark:divide-slate-800">{cloud.map((backup) => <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" key={backup.id}><span>{date(backup.modifiedAt)} · {size(backup.size)}<span className="mt-1 block break-all text-xs text-slate-500">{backup.id}</span></span><Button variant="outline" size="sm" disabled={!!downloading} onClick={() => void download(backup.id)}><Download className="h-4 w-4" />{downloading === backup.id ? 'Downloading…' : 'Download'}</Button></li>)}</ul> : <p className="text-sm text-slate-500">No backup files found for this database.</p>)}
      {continuation && <Button variant="outline" disabled={discover.isPending} onClick={() => discover.mutate(continuation)}>Load more</Button>}
    </section>
    <div className={panel + ' space-y-2 text-sm text-slate-500'}><h2 className="font-semibold text-slate-900 dark:text-slate-100">Recovery and data protection</h2><p>Backups include database records, deleted records still in Trash, related records and team logins. Uploaded photos, PDFs and other files need their own storage backup.</p><p>Keep the backup encryption key in a separate password manager. An administrator can validate and restore a download into a new recovery database using the server recovery tool.</p><p>Changes after the last successful backup are not included. Enable continuous database backups with your database provider for stronger protection, and test a recovery regularly.</p></div>
  </div>;
}
