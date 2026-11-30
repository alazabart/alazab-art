import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SignProfile } from "@/lib/sign/types";

interface AuthValue {
  user: User | null;
  loading: boolean;
  profile: SignProfile | null;
  isStaff: boolean;
  isAdmin: boolean;
  accessLoading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setLoading(false);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id ?? null;

  const access = useQuery({
    queryKey: ["sign-access", userId],
    enabled: !!userId,
    queryFn: async () => {
      // Creating the profile is what links an invited email to its role.
      await supabase.from("sign_profiles").upsert({ user_id: userId! }, { onConflict: "user_id", ignoreDuplicates: true });
      const [profile, roles] = await Promise.all([
        supabase.from("sign_profiles").select("*").eq("user_id", userId!).maybeSingle(),
        supabase.from("sign_user_roles").select("role").eq("user_id", userId!),
      ]);
      if (profile.error) throw profile.error;
      if (roles.error) throw roles.error;
      return { profile: profile.data, roles: (roles.data ?? []).map((r) => r.role) };
    },
  });

  const value = useMemo<AuthValue>(() => ({
    user: session?.user ?? null,
    loading,
    profile: access.data?.profile ?? null,
    isStaff: (access.data?.roles.length ?? 0) > 0,
    isAdmin: access.data?.roles.includes("admin") ?? false,
    accessLoading: !!userId && access.isLoading,
    signOut: async () => { await supabase.auth.signOut(); qc.clear(); },
    refreshProfile: () => { qc.invalidateQueries({ queryKey: ["sign-access", userId] }); },
  }), [session, loading, access.data, access.isLoading, userId, qc]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
