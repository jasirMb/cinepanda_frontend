"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  fetchProfile,
  updateProfile,
  type Profile,
  type UpdateProfilePayload,
} from "@/lib/api/profile";
import { useAuthStore } from "@/store/auth-store";
import { useSettingsStore } from "@/store/settings-store";

export const profileKeys = {
  all: ["profile"] as const,
  me: () => [...profileKeys.all, "me"] as const,
};

export function useProfile() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  return useQuery<Profile>({
    queryKey: profileKeys.me(),
    queryFn: fetchProfile,
    enabled: isAuthenticated && !!user && !user.mustChangePassword,
    staleTime: 5 * 60_000,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const setProfile = useSettingsStore((s) => s.setProfile);
  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) => updateProfile(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(profileKeys.me(), data);
      setProfile({
        name: data.name,
        email: data.email,
        avatarUrl: data.avatarUrl ?? "",
        avatarKey: data.avatarKey ?? "",
      });
    },
  });
}

/**
 * Hydrates the settings store from the server-side profile on mount.
 * Keeps the persisted zustand `profile` in sync with whatever the backend
 * reports so consumers that read from the store (e.g. the dashboard
 * greeting) see the authoritative value without each component having to
 * fetch on its own.
 */
export function useProfileHydrator() {
  const query = useProfile();
  const setProfile = useSettingsStore((s) => s.setProfile);
  useEffect(() => {
    if (query.data) {
      setProfile({
        name: query.data.name,
        email: query.data.email,
        avatarUrl: query.data.avatarUrl ?? "",
        avatarKey: query.data.avatarKey ?? "",
      });
    }
  }, [query.data, setProfile]);
}
