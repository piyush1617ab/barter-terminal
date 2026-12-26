import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export interface NextActionItem {
  label: string;
  description: string;
  to: string;
}

export function NextActions({
  title = "Suggested next steps",
  items,
}: {
  title?: string;
  items: NextActionItem[];
}) {
  if (!items.length) return null;

  return (
    <section className="rounded-md border border-border bg-card p-4 space-y-3">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Link
            key={item.to + item.label}
            to={item.to}
            className="group flex items-start justify-between gap-3 rounded-md border border-border bg-background px-3.5 py-2.5 hover:bg-accent/60 transition"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-semibold text-foreground group-hover:underline">
                {item.label}
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">
                {item.description}
              </p>
            </div>
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        ))}
      </div>
    </section>
  );
}
