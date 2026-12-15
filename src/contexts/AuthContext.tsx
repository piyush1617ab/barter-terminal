import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { isFetchOrNetworkError } from "@/lib/localStore";
import type { User, Session } from "@supabase/supabase-js";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, name: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Remove any legacy local pseudo-auth records so sessions are strictly cloud-verified
    localStorage.removeItem("tradesense_local_user");
    localStorage.removeItem("barter_local_user");
    localStorage.removeItem("barter_local_accounts");

    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess ?? null);
      setUser(sess?.user ?? null);
    });

    supabase.auth.getSession().then(({ data: { session: sess } }) => {
      setSession(sess ?? null);
      setUser(sess?.user ?? null);
      setLoading(false);
    }).catch(() => {
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || !password) {
      return { error: "Please enter a valid email and password" };
    }
    if (!isSupabaseConfigured) {
      return { error: "Cloud authentication is not configured." };
    }
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (!error) return { error: null };
      if (isFetchOrNetworkError(error)) {
        return { error: "Authentication service unreachable. Please wake/verify your Supabase project." };
      }
      return { error: error.message };
    } catch (err) {
      if (isFetchOrNetworkError(err)) {
        return { error: "Authentication service unreachable. Please wake/verify your Supabase project." };
      }
      return { error: (err as Error)?.message || "Sign in failed" };
    }
  };

  const signInWithGoogle = async () => {
    if (!isSupabaseConfigured) {
      return { error: "Cloud authentication is not configured." };
    }
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/overview`,
        },
      });
      return { error: error ? error.message : null };
    } catch (err) {
      return { error: (err as Error)?.message || "Google sign-in failed" };
    }
  };

  const signUp = async (email: string, password: string, name: string) => {
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: "Please enter a valid email address" };
    }
    if (password.length < 6) {
      return { error: "Password must be at least 6 characters" };
    }
    if (!isSupabaseConfigured) {
      return { error: "Cloud authentication is not configured." };
    }
    try {
      const { error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { name: name.trim() },
          emailRedirectTo: `${window.location.origin}/overview`,
        },
      });
      if (!error) return { error: null };
      if (isFetchOrNetworkError(error)) {
        return { error: "Authentication service unreachable. Please wake/verify your Supabase project." };
      }
      return { error: error.message };
    } catch (err) {
      if (isFetchOrNetworkError(err)) {
        return { error: "Authentication service unreachable. Please wake/verify your Supabase project." };
      }
      return { error: (err as Error)?.message || "Sign up failed" };
    }
  };

  const signOut = async () => {
    setUser(null);
    setSession(null);
    if (isSupabaseConfigured) {
      await supabase.auth.signOut().catch(() => {});
    }
  };

  const resetPassword = async (email: string) => {
    if (!isSupabaseConfigured) {
      return { error: "Cloud authentication is not configured." };
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      return { error: error?.message ?? null };
    } catch (err) {
      return { error: (err as Error)?.message || "Password reset failed" };
    }
  };

  const updatePassword = async (password: string) => {
    if (!isSupabaseConfigured) {
      return { error: "Cloud authentication is not configured." };
    }
    try {
      const { error } = await supabase.auth.updateUser({ password });
      return { error: error?.message ?? null };
    } catch (err) {
      return { error: (err as Error)?.message || "Failed to update password" };
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signIn, signInWithGoogle, signUp, signOut, resetPassword, updatePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
