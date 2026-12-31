"use client";

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Pencil, Plus, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { ACCESS_SECTIONS, AccessModule } from '@/lib/access';
import { createTeamAccount, fetchTeam, resetTeamPassword, TeamAccount, TeamAccountPayload, updateTeamAccount } from '@/lib/api/team';
import { useAccess } from '@/hooks/useAccess';
import { useStaff } from '@/hooks/useStaff';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog } from '@/components/ui/dialog';

const inputStyle = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950';
const emptyForm = (): TeamAccountPayload => ({ name: '', email: '', password: '', role: 'MEMBER', permissions: ['leads'], staffId: null });

export default function TeamPage() {
  const { user, isAdmin } = useAccess();
  const queryClient = useQueryClient();
  const team = useQuery({ queryKey: ['team'], queryFn: fetchTeam, enabled: isAdmin });
  const staff = useStaff().data ?? [];
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TeamAccount | null>(null);
  const [form, setForm] = useState<TeamAccountPayload>(emptyForm);
  const [resetting, setResetting] = useState<TeamAccount | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState('');
  const accounts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (team.data ?? []).filter((member) => `${member.name} ${member.email} ${member.username}`.toLowerCase().includes(query));
  }, [team.data, search]);
  const save = useMutation({
    mutationFn: () => editing ? updateTeamAccount(editing.id, { ...form, password: undefined }) : createTeamAccount(form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team'] });
      queryClient.invalidateQueries({ queryKey: ['session'] });
      setOpen(false); setForm(emptyForm());
      toast.success(editing ? 'Team account updated' : 'Team login created. Share the temporary password with this person.');
    },
    onError: (error: any) => setFormError(error?.response?.data?.error ?? 'Unable to save team account'),
  });
  const toggle = useMutation({
    mutationFn: (member: TeamAccount) => updateTeamAccount(member.id, { isActive: !member.isActive }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['team'] }); toast.success('Account access updated'); },
    onError: (error: any) => toast.error(error?.response?.data?.error ?? 'Unable to update account'),
  });
  const reset = useMutation({
    mutationFn: () => resetTeamPassword(resetting!.id, temporaryPassword),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team'] });
      setResetting(null); setTemporaryPassword(''); setConfirmPassword('');
      toast.success('Password reset. Existing sessions are signed out. Share the temporary password with this person.');
    },
    onError: (error: any) => setFormError(error?.response?.data?.error ?? 'Unable to reset password'),
  });
  function edit(member?: TeamAccount) {
    setEditing(member ?? null);
    setForm(member ? { name: member.name, email: member.email, role: member.role, permissions: member.permissions, staffId: member.staffId ?? null } : emptyForm());
    setFormError(''); setConfirmPassword(''); setOpen(true);
  }
  function setPermission(section: AccessModule, checked: boolean) {
    setForm((current) => {
      const next = new Set(current.permissions);
      if (checked) {
        next.add(section);
        if (section === 'dashboard' || section === 'payment-accounts') next.add('ledger');
      } else {
        next.delete(section);
        if (section === 'ledger') { next.delete('dashboard'); next.delete('payment-accounts'); }
      }
      return { ...current, permissions: [...next] };
    });
  }
  if (!isAdmin) return null;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="flex items-center gap-2 text-xl font-semibold"><ShieldCheck className="h-5 w-5 text-cine-primary" />Team & Access</h1><p className="mt-1 text-sm text-slate-500">Create individual logins and choose the sections each person can open and manage.</p></div>
      <Button onClick={() => edit()}><Plus className="h-4 w-4" />Add team member</Button>
    </div>
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">Staff records track attendance and salary. Create a login here to give a staff member access to the app. Only administrators can manage logins and permissions.</div>
    <Input aria-label="Search team members" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email" className="max-w-md" />
    {team.isError ? <div role="alert" className="rounded-lg border border-red-200 p-4 text-sm text-red-600">Unable to load team accounts. <button type="button" className="underline" onClick={() => team.refetch()}>Retry</button></div> : team.isLoading ? <p className="text-sm text-slate-500">Loading team…</p> : <div className="space-y-3">
      {accounts.length === 0 && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-500">No team members match your search.</p>}
      {accounts.map((member) => <div key={member.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{member.name}</h2><span className="rounded bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">{member.isOwner ? 'Main administrator' : member.role === 'ADMIN' ? 'Administrator' : 'Team member'}</span><span className={member.isActive ? 'text-xs text-emerald-600' : 'text-xs text-red-500'}>{member.isActive ? 'Active' : 'Disabled'}</span>{member.mustChangePassword && <span className="text-xs text-amber-600">Password change required</span>}</div>
          <p className="mt-1 text-sm text-slate-500">{member.email || member.username}{member.id === user?.id ? ' · You' : ''}</p>
          {member.staffId && <p className="mt-1 text-xs text-slate-500">Staff: {staff.find((person) => person._id === member.staffId)?.name ?? 'Linked staff member'}</p>}
          <div className="mt-2 flex flex-wrap gap-1">{member.role === 'ADMIN' ? <span className="text-xs text-slate-500">All sections and team administration</span> : member.permissions.length ? ACCESS_SECTIONS.filter((section) => member.permissions.includes(section.id)).map((section) => <span key={section.id} className="rounded bg-cine-primary/10 px-2 py-0.5 text-xs text-cine-primary">{section.label}</span>) : <span className="text-xs text-slate-500">No sections assigned</span>}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          {(!member.isOwner || member.id === user?.id) && <Button size="sm" variant="outline" onClick={() => edit(member)}><Pencil className="h-3.5 w-3.5" />Edit access</Button>}
          {!member.isOwner && member.id !== user?.id && <>
            <Button size="sm" variant="outline" onClick={() => { setResetting(member); setTemporaryPassword(''); setConfirmPassword(''); setFormError(''); }}><KeyRound className="h-3.5 w-3.5" />Reset password</Button>
            <Button size="sm" variant="outline" onClick={() => toggle.mutate(member)} disabled={toggle.isPending}>{member.isActive ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}{member.isActive ? 'Disable login' : 'Enable login'}</Button>
          </>}
        </div>
      </div>)}
    </div>}
    <Dialog open={open} onClose={() => { if (!save.isPending) setOpen(false); }} className="max-h-[90vh] overflow-y-auto">
      <form className="space-y-4 p-5 sm:p-6" onSubmit={(event) => { event.preventDefault(); if (!editing && form.password !== confirmPassword) { setFormError('Passwords do not match'); return; } setFormError(''); save.mutate(); }}>
        <h2 className="pr-7 text-lg font-semibold">{editing ? 'Edit team access' : 'Add team member'}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm"><span>Name</span><Input required maxLength={100} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} autoComplete="off" /></label>
          <label className="space-y-1 text-sm"><span>Login email</span><Input required type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} autoComplete="off" /></label>
          <label className="space-y-1 text-sm"><span>Role</span><select className={inputStyle} value={form.role} disabled={editing?.isOwner || editing?.id === user?.id} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as 'ADMIN' | 'MEMBER' }))}><option value="MEMBER">Team member</option><option value="ADMIN">Administrator</option></select></label>
          <label className="space-y-1 text-sm"><span>Link to staff (optional)</span><select className={inputStyle} value={form.staffId ?? ''} onChange={(e) => setForm((f) => ({ ...f, staffId: e.target.value || null }))}><option value="">No staff record</option>{staff.map((person) => <option key={person._id} value={person._id}>{person.name}</option>)}</select></label>
          {!editing && <>
            <label className="space-y-1 text-sm"><span>Temporary password</span><Input type="password" autoComplete="new-password" required minLength={10} value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} /></label>
            <label className="space-y-1 text-sm"><span>Confirm temporary password</span><Input type="password" autoComplete="new-password" required minLength={10} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} /></label>
          </>}
        </div>
        {!editing && <p className="text-xs text-slate-500">Use at least 10 characters. Share this temporary password directly with the person. They must change it when signing in.</p>}
        {form.role === 'ADMIN' ? <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">Administrators can access all sections, manage team accounts and reset other members’ passwords.</p> : <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">Allowed sections</legend>
          <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" onClick={() => setForm((f) => ({ ...f, permissions: ['leads'] }))}>Leads only</Button><Button type="button" size="sm" variant="outline" onClick={() => setForm((f) => ({ ...f, permissions: ACCESS_SECTIONS.filter((s) => !['ledger', 'dashboard', 'payment-accounts'].includes(s.id)).map((s) => s.id) }))}>All except financial sections</Button><Button type="button" size="sm" variant="outline" onClick={() => setForm((f) => ({ ...f, permissions: [] }))}>Clear all</Button></div>
          <p className="text-xs text-slate-500">Dashboard and Payment Accounts include financial data, so they require Ledger access. Staff and Labours include their own payroll information.</p>
          <div className="grid gap-2 sm:grid-cols-2">{ACCESS_SECTIONS.map((section) => <label key={section.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800"><input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.permissions.includes(section.id)} onChange={(e) => setPermission(section.id, e.target.checked)} /><span><span className="block font-medium">{section.label}</span><span className="text-xs text-slate-500">{section.description}</span></span></label>)}</div>
        </fieldset>}
        {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={save.isPending}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : editing ? 'Save access' : 'Create login'}</Button></div>
      </form>
    </Dialog>
    <Dialog open={!!resetting} onClose={() => { if (!reset.isPending) { setResetting(null); setTemporaryPassword(''); setConfirmPassword(''); } }}>
      <form className="space-y-4 p-6" onSubmit={(event) => { event.preventDefault(); if (temporaryPassword !== confirmPassword) { setFormError('Passwords do not match'); return; } setFormError(''); reset.mutate(); }}>
        <h2 className="pr-7 text-lg font-semibold">Reset password</h2><p className="text-sm text-slate-500">Set a temporary password for {resetting?.name}. Existing sessions will be signed out immediately. They must choose a new password when signing in.</p>
        <label className="block space-y-1 text-sm"><span>Temporary password</span><Input type="password" autoComplete="new-password" minLength={10} required value={temporaryPassword} onChange={(e) => setTemporaryPassword(e.target.value)} /></label>
        <label className="block space-y-1 text-sm"><span>Confirm temporary password</span><Input type="password" autoComplete="new-password" minLength={10} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} /></label>
        {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setResetting(null)} disabled={reset.isPending}>Cancel</Button><Button type="submit" disabled={reset.isPending}>{reset.isPending ? 'Resetting…' : 'Reset password'}</Button></div>
      </form>
    </Dialog>
  </div>;
}
