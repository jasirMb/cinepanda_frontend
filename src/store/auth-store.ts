"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SessionUser } from '@/lib/access';
import { useSettingsStore } from './settings-store';

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  hasHydrated: boolean;
  user: SessionUser | null;
  setUser: (user: SessionUser) => void;
  login: (token: string, refreshToken: string, user?: SessionUser) => void;
  setTokens: (token: string, refreshToken: string, user?: SessionUser) => void;
  logout: () => void;
}

type SetAuthState = (partial: Partial<AuthState>) => void;
let setAuthState: SetAuthState | undefined;

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => {
      setAuthState = set;
      return {
      token: null,
      refreshToken: null,
      isAuthenticated: false,
      hasHydrated: false,
      user: null,
      setUser: (user: SessionUser) => set({ user }),
      login: (token: string, refreshToken: string, user?: SessionUser) => {
        useSettingsStore.getState().setProfile({ name: '', email: '', avatarUrl: '', avatarKey: '' });
        set({
          token,
          refreshToken,
          isAuthenticated: true,
          user: user ?? null,
        });
      },
      setTokens: (token: string, refreshToken: string, user?: SessionUser) =>
        set({
          token,
          refreshToken,
          isAuthenticated: true,
          ...(user ? { user } : {}),
        }),
      logout: () => {
        useSettingsStore.getState().setProfile({ name: '', email: '', avatarUrl: '', avatarKey: '' });
        set({
          token: null,
          refreshToken: null,
          user: null,
          isAuthenticated: false
        });
      }
      };
    },
    {
      name: "cinepanda-auth",
      partialize: (state) => ({
        token: state.token,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated
      }),
      onRehydrateStorage: () => (state, error) => {
        setAuthState?.({ hasHydrated: true });
      }
    }
  )
);

