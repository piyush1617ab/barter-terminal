import { Link } from "react-router-dom";

export function BarterLogo({ to = "/", compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 focus:outline-none">
      <img
        src="/barter-logo.jpg"
        alt="Barter logo"
        width={28}
        height={28}
        className="h-7 w-7 rounded-md object-cover shrink-0 border border-border/40"
      />
      {!compact && (
        <span className="text-[17px] font-semibold tracking-tight text-foreground">
          Barter
        </span>
      )}
    </Link>
  );
}
