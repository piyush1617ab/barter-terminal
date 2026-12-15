import { Link } from "react-router-dom";

export function BarterLogo({ to = "/", compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group focus:outline-none">
      <svg
        width="26"
        height="26"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="6" fill="#172C3A" />
        <path
          d="M8 9.5H17.5C19.9853 9.5 22 11.5147 22 14C22 15.6569 21.1046 17.1046 19.75 17.8868C21.391 18.6132 22.5 20.2465 22.5 22.125C22.5 24.6793 20.4293 26.75 17.875 26.75H8V9.5Z"
          stroke="#F7F5EF"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M8 17.75H18" stroke="#B79560" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="24.5" cy="8.5" r="2.2" fill="#476653" />
      </svg>
      {!compact && (
        <span className="font-editorial text-xl font-semibold tracking-tight text-foreground">
          Barter
        </span>
      )}
    </Link>
  );
}
