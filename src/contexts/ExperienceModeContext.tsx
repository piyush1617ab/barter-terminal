import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";

export type ExperienceMode = "guided" | "advanced";

export const EXPERIENCE_MODE_STORAGE_KEY = "barter:experience-mode";

export function getStoredExperienceMode(): ExperienceMode {
  if (typeof window === "undefined") return "guided";
  try {
    const raw = window.localStorage.getItem(EXPERIENCE_MODE_STORAGE_KEY);
    if (raw === "advanced" || raw === "guided") return raw;
  } catch {
    // ignore storage errors
  }
  return "guided";
}

export function setStoredExperienceMode(mode: ExperienceMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EXPERIENCE_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

interface ExperienceModeContextValue {
  mode: ExperienceMode;
  isGuided: boolean;
  isAdvanced: boolean;
  setMode: (mode: ExperienceMode) => void;
  toggleMode: () => void;
}

const ExperienceModeContext = createContext<ExperienceModeContextValue>({
  mode: "guided",
  isGuided: true,
  isAdvanced: false,
  setMode: () => {},
  toggleMode: () => {},
});

export function ExperienceModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ExperienceMode>(() => getStoredExperienceMode());

  useEffect(() => {
    setStoredExperienceMode(mode);
  }, [mode]);

  const setMode = useCallback((next: ExperienceMode) => {
    setModeState(next);
    setStoredExperienceMode(next);
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((prev) => {
      const next = prev === "guided" ? "advanced" : "guided";
      setStoredExperienceMode(next);
      return next;
    });
  }, []);

  return (
    <ExperienceModeContext.Provider
      value={{
        mode,
        isGuided: mode === "guided",
        isAdvanced: mode === "advanced",
        setMode,
        toggleMode,
      }}
    >
      {children}
    </ExperienceModeContext.Provider>
  );
}

export const useExperienceMode = () => useContext(ExperienceModeContext);
