import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { isFetchOrNetworkError, readLocalStore, writeLocalStore } from "@/lib/localStore";
import type { User, Session } from "@supabase/supabase-js";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, name: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const LOCAL_USER_KEY = "barter_local_user";
const LOCAL_ACCOUNTS_KEY = "barter_local_accounts";

interface LocalAccountRecord {
  email: string;
  passwordHash: string;
  name: string;
}

async function hashLocalPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function buildLocalUser(email: string, name?: string): User {
  return {
    id: `local-${email.trim().toLowerCase()}`,
    aud: "authenticated",
    role: "authenticated",
    email: email.trim(),
    email_confirmed_at: new Date().toISOString(),
    app_metadata: { provider: "local" },
    user_metadata: { name: name?.trim() || email.split("@")[0] },
    created_at: new Date().toISOString(),
  } as User;
}

async function authenticateLocally(
  email: string,
  password: string,
  name?: string,
  isSignUp = false
): Promise<{ user?: User; error: string | null }> {
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { error: "Please enter a valid email address" };
  }
  if (!password || password.length < 6) {
    return { error: "Password must be at least 6 characters" };
  }
  const accounts = readLocalStore<Record<string, LocalAccountRecord>>(LOCAL_ACCOUNTS_KEY, {});
  const existing = accounts[normalized];
  const passwordHash = await hashLocalPassword(password, normalized);

  if (isSignUp) {
    if (existing) {
      return { error: "An account with this email already exists" };
    }
    accounts[normalized] = {
      email: email.trim(),
      passwordHash,
      name: name?.trim() || email.split("@")[0],
    };
    writeLocalStore(LOCAL_ACCOUNTS_KEY, accounts);
    const localUser = buildLocalUser(email, accounts[normalized].name);
    writeLocalStore(LOCAL_USER_KEY, localUser);
    return { user: localUser, error: null };
  }

  if (!existing || existing.passwordHash !== passwordHash) {
    return { error: "Invalid email or password" };
  }
  const accountName = existing.name || name || email.split("@")[0];
  const localUser = buildLocalUser(email, accountName);
  writeLocalStore(LOCAL_USER_KEY, localUser);
  return { user: localUser, error: null };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const rawLocal = localStorage.getItem(LOCAL_USER_KEY);
    if (rawLocal) {
      try {
        const parsed = JSON.parse(rawLocal) as User;
        setUser(parsed);
      } catch {
        localStorage.removeItem(LOCAL_USER_KEY);
      }
    }

    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, sess) => {
      if (sess) {
        setSession(sess);
        setUser(sess.user);
      }
    });

    supabase.auth.getSession().then(({ data: { session: sess } }) => {
      if (sess) {
        setSession(sess);
        setUser(sess.user);
      }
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
    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (!error) return { error: null };
        if (isFetchOrNetworkError(error)) {
          return { error: "Authentication server unreachable. Please try again." };
        }
        return { error: error.message };
      } catch (err) {
        if (isFetchOrNetworkError(err)) {
          return { error: "Authentication server unreachable. Please try again." };
        }
        return { error: (err as Error)?.message || "Sign in failed" };
      }
    }
    const local = await authenticateLocally(cleanEmail, password);
    if (local.user) setUser(local.user);
    return { error: local.error };
  };

  const signUp = async (email: string, password: string, name: string) => {
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: "Please enter a valid email address" };
    }
    if (password.length < 6) {
      return { error: "Password must be at least 6 characters" };
    }
    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { name },
            emailRedirectTo: `${window.location.origin}/`,
          },
        });
        if (!error) return { error: null };
        if (isFetchOrNetworkError(error)) {
          return { error: "Authentication server unreachable. Please try again." };
        }
        return { error: error.message };
      } catch (err) {
        if (isFetchOrNetworkError(err)) {
          return { error: "Authentication server unreachable. Please try again." };
        }
        return { error: (err as Error)?.message || "Sign up failed" };
      }
    }
    const local = await authenticateLocally(cleanEmail, password, name, true);
    if (local.user) setUser(local.user);
    return { error: local.error };
  };

  const signOut = async () => {
    localStorage.removeItem(LOCAL_USER_KEY);
    setUser(null);
    setSession(null);
    if (isSupabaseConfigured) {
      await supabase.auth.signOut().catch(() => {});
    }
  };

  const resetPassword = async (email: string) => {
    if (!isSupabaseConfigured) {
      return { error: "Password reset email is unavailable in offline/local mode. Sign in or create a new local profile." };
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error && isFetchOrNetworkError(error)) {
        return { error: "Authentication server unreachable. Please sign in directly." };
      }
      return { error: error?.message ?? null };
    } catch {
      return { error: "Authentication server unreachable. Please sign in directly." };
    }
  };

  const updatePassword = async (password: string) => {
    if (!isSupabaseConfigured || user?.id?.startsWith("local-")) {
      if (!user?.email) return { error: "Not signed in" };
      const accounts = readLocalStore<Record<string, LocalAccountRecord>>(LOCAL_ACCOUNTS_KEY, {});
      const normalized = user.email.toLowerCase();
      const passwordHash = await hashLocalPassword(password, normalized);
      accounts[normalized] = {
        email: user.email,
        passwordHash,
        name: user.user_metadata?.name || user.email.split("@")[0],
      };
      writeLocalStore(LOCAL_ACCOUNTS_KEY, accounts);
      return { error: null };
    }
    try {
      const { error } = await supabase.auth.updateUser({ password });
      return { error: error?.message ?? null };
    } catch (err) {
      return { error: (err as Error)?.message || "Failed to update password" };
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signIn, signUp, signOut, resetPassword, updatePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
