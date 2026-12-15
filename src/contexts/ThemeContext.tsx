import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { isLocalSessionUser } from "@/lib/localStore";
import { useAuth } from "./AuthContext";

type Theme = "light" | "dark";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window === "undefined") return "light";
    const stored = localStorage.getItem("theme") as Theme | null;
    return stored || "light";
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  // Sync from profile when logged in
  useEffect(() => {
    if (!user || !isSupabaseConfigured || isLocalSessionUser(user)) return;
    supabase
      .from("profiles")
      .select("theme")
      .eq("id", user.id)
      .maybeSingle()
      .then(
        ({ data }) => {
          if (data?.theme && (data.theme === "light" || data.theme === "dark")) {
            setThemeState(data.theme as Theme);
          }
        },
        () => {}
      );
  }, [user]);

  const setTheme = (t: Theme) => {
    setThemeState(t);
    if (user && isSupabaseConfigured && !isLocalSessionUser(user)) {
      supabase.from("profiles").update({ theme: t }).eq("id", user.id).then(() => {}, () => {});
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggle: () => setTheme(theme === "dark" ? "light" : "dark") }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
