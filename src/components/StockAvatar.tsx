interface Props {
  symbol: string;
  size?: number;
  className?: string;
}

export function StockAvatar({ symbol, size = 36, className = "" }: Props) {
  const initials = symbol.slice(0, 2).toUpperCase();
  const fontSize = Math.max(10, Math.round(size * 0.36));
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-md border border-border bg-secondary font-semibold tracking-tight text-foreground ${className}`}
      style={{
        width: size,
        height: size,
        fontSize,
      }}
    >
      {initials}
    </div>
  );
}
