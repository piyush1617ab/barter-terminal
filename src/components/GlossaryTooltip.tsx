import { ReactNode, useState } from "react";
import { Info, ChevronDown, ChevronUp } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GLOSSARY_LIBRARY, GLOSSARY_STRINGS } from "@/data/glossary";

export function GlossaryTooltip({
  term,
  children,
  showIcon = true,
}: {
  term: string;
  children?: ReactNode;
  showIcon?: boolean;
}) {
  const entry = GLOSSARY_LIBRARY[term];
  const [expanded, setExpanded] = useState(false);

  if (!entry) return <>{children || term}</>;

  return (
    <Popover onOpenChange={(open) => !open && setExpanded(false)}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-left underline decoration-dotted decoration-muted-foreground/60 underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-sm"
          aria-label={`Explain ${term}`}
        >
          <span>{children || term}</span>
          {showIcon && <Info className="h-3 w-3 text-muted-foreground shrink-0" />}
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="w-80 max-w-[calc(100vw-2rem)] p-3.5 text-xs leading-relaxed space-y-2 z-50"
      >
        <div className="font-semibold text-foreground">{entry.term}</div>
        <p className="text-muted-foreground">{entry.summary}</p>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground hover:underline pt-0.5"
        >
          {expanded ? (
            <>
              Hide details <ChevronUp className="h-3 w-3" />
            </>
          ) : (
            <>
              Formula, limitations &amp; next step <ChevronDown className="h-3 w-3" />
            </>
          )}
        </button>

        {expanded && (
          <div className="space-y-2 border-t border-border pt-2 text-[11px]">
            <div>
              <span className="font-semibold text-foreground">How it&apos;s calculated: </span>
              <span className="font-mono text-muted-foreground">{entry.formula}</span>
            </div>
            <div>
              <span className="font-semibold text-foreground">Why it matters: </span>
              <span className="text-muted-foreground">{entry.whyItMatters}</span>
            </div>
            <div>
              <span className="font-semibold text-foreground">Limitations: </span>
              <span className="text-muted-foreground">{entry.limitations}</span>
            </div>
            <div>
              <span className="font-semibold text-foreground">Next step: </span>
              <span className="text-muted-foreground">{entry.nextStep}</span>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export const GLOSSARY_TERMS = GLOSSARY_STRINGS;
