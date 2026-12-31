"use client";

import { useEffect } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchSession } from '@/lib/api/auth';
import { canVisit, homePath } from '@/lib/access';
import Link from 'next/link';

interface AuthGuardProps {
  children: React.ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, hasHydrated, token, user, setUser, logout } = useAuthStore();
  const queryClient = useQueryClient();
  const session = useQuery({
    queryKey: ['session', token], queryFn: fetchSession,
    enabled: hasHydrated && isAuthenticated,
    retry: false, refetchInterval: 30000, refetchOnWindowFocus: 'always',
  });
  useEffect(() => {
    if (!session.data || user === session.data) return;
    if (user && (user.id !== session.data.id || user.role !== session.data.role || JSON.stringify(user.permissions) !== JSON.stringify(session.data.permissions))) {
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'session' });
    }
    setUser(session.data);
  }, [session.data, user, setUser, queryClient]);
  useEffect(() => {
    if (session.data?.mustChangePassword && pathname !== '/account') router.replace('/account');
  }, [session.data, pathname, router]);

  useEffect(() => {
    if (!hasHydrated) {
      return;
    }
    if (!isAuthenticated) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [hasHydrated, isAuthenticated, router, pathname]);

  if (!hasHydrated || !isAuthenticated || session.isPending || (session.data && user !== session.data)) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center gap-5 bg-gradient-to-b from-white to-slate-100 dark:from-slate-950 dark:to-slate-900">
        <div className="relative flex items-center justify-center">
          <span className="absolute h-20 w-20 animate-ping rounded-full bg-cine-primary/10" />
          <Image
            src="/cinepanda-logo.png"
            alt="Cinepanda"
            width={56}
            height={56}
            priority
            className="relative h-14 w-14 object-contain drop-shadow-sm"
          />
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin text-cine-primary" />
          Checking authentication…
        </div>
      </div>
    );
  }

  if (!session.data) {
    return <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <p>Unable to verify your account. Please retry or sign in again.</p>
      <button type="button" onClick={() => session.refetch()} className="text-cine-primary underline">Retry</button>
      <button type="button" onClick={() => { logout(); router.replace('/login'); }} className="text-cine-primary underline">Sign in again</button>
    </div>;
  }
  if (session.data.mustChangePassword && pathname !== '/account') return null;
  if (!canVisit(session.data, pathname)) {
    return <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">Access not assigned</h1>
      <p>Your administrator hasn’t given you access to this section.</p>
      <Link href={homePath(session.data)} className="text-cine-primary underline">Go to your workspace</Link>
      <button type="button" onClick={() => { logout(); router.replace('/login'); }} className="text-cine-primary underline">Sign out</button>
    </div>;
  }

  return <>{children}</>;
}

