interface Props {
  className?: string;
  height?: string | number;
}

export function Skeleton({ className = "", height }: Props) {
  return (
    <div
      className={`barter-shimmer rounded-md ${className}`}
      style={{ height: typeof height === "number" ? `${height}px` : height }}
    />
  );
}
