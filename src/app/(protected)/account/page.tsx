"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { changePassword } from '@/lib/api/auth';
import { useAuthStore } from '@/store/auth-store';
import { homePath } from '@/lib/access';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export default function AccountPage() {
  const user = useAuthStore((state) => state.user);
  const setTokens = useAuthStore((state) => state.setTokens);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const mutation = useMutation({
    mutationFn: () => changePassword(currentPassword, newPassword),
    onSuccess: (data) => {
      setTokens(data.token, data.refreshToken, data.user);
      queryClient.clear();
      setCurrentPassword(''); setNewPassword(''); setConfirmation('');
      toast.success('Password changed. Other sessions have been signed out.');
      router.replace(homePath(data.user));
    },
    onError: (error: any) => toast.error(error?.response?.data?.error ?? 'Unable to change password'),
  });
  return <div className="mx-auto max-w-xl space-y-5">
    <div><h1 className="text-xl font-semibold">Account & Password</h1><p className="mt-1 text-sm text-slate-500">Signed in as {user?.email || user?.username}</p></div>
    {user?.mustChangePassword && <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">Set a new password before opening your assigned sections. Enter the temporary password provided by your administrator as your current password.</p>}
    {!user?.mustChangePassword && user?.role === 'MEMBER' && user.permissions.length === 0 && <p className="rounded-lg border border-slate-200 p-4 text-sm text-slate-500">Your account is active. Ask your administrator to assign the sections you need.</p>}
    <form className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900" onSubmit={(event) => { event.preventDefault(); if (newPassword !== confirmation) { toast.error('New passwords do not match'); return; } mutation.mutate(); }}>
      <label className="block space-y-1 text-sm"><span>Current password</span><Input type="password" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></label>
      <label className="block space-y-1 text-sm"><span>New password</span><Input type="password" autoComplete="new-password" minLength={10} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></label>
      <label className="block space-y-1 text-sm"><span>Confirm new password</span><Input type="password" autoComplete="new-password" minLength={10} required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></label>
      <p className="text-xs text-slate-500">Use at least 10 characters. Password changes sign out other sessions.</p>
      <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Change password'}</Button>
    </form>
  </div>;
}
