"use client";
import { useAuthStore } from '@/store/auth-store';
import { AccessModule, hasAccess } from '@/lib/access';

export function useAccess() {
  const user = useAuthStore((state) => state.user);
  return { user, isAdmin: user?.role === 'ADMIN' && !user.mustChangePassword,
    can: (section: AccessModule) => !!user && !user.mustChangePassword && hasAccess(user, section) };
}
