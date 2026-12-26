import { useExperienceMode } from "@/contexts/ExperienceModeContext";

export function ExperienceModeToggle({ compact = false }: { compact?: boolean }) {
  const { mode, setMode } = useExperienceMode();

  return (
    <div
      role="group"
      aria-label="Experience mode"
      className="inline-flex items-center rounded-md border border-border bg-card p-0.5 text-[11px]"
    >
      <button
        type="button"
        onClick={() => setMode("guided")}
        aria-pressed={mode === "guided"}
        className={`rounded px-2 py-1 font-medium transition ${
          mode === "guided"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:text-foreground"
        }`}
        title="Plain-English explanations and essential metrics first"
      >
        {compact ? "Guided" : "Guided Mode"}
      </button>
      <button
        type="button"
        onClick={() => setMode("advanced")}
        aria-pressed={mode === "advanced"}
        className={`rounded px-2 py-1 font-medium transition ${
          mode === "advanced"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:text-foreground"
        }`}
        title="Full technical metrics, indicators, and quantitative density"
      >
        {compact ? "Advanced" : "Advanced Mode"}
      </button>
    </div>
  );
}
