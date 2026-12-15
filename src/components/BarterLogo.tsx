import { Link } from "react-router-dom";

export function BarterLogo({ to = "/", compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 focus:outline-none">
      <svg
        width="26"
        height="26"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="7" className="fill-foreground" />
        <path
          d="M9.5 8.5H17C19.4853 8.5 21.5 10.5147 21.5 13C21.5 14.52 20.746 15.864 19.59 16.68C21.18 17.39 22.25 18.99 22.25 20.85C22.25 23.35 20.22 25.38 17.72 25.38H9.5V8.5Z"
          className="stroke-background"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 16.75H18.25"
          className="stroke-background"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      {!compact && (
        <span className="text-[17px] font-semibold tracking-tight text-foreground">
          Barter
        </span>
      )}
    </Link>
  );
}
