import type { HTMLAttributes } from "react";

const variants: Record<string, string> = {
  easy: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  medium: "bg-amber-50 text-amber-900 ring-amber-600/25",
  hard: "bg-red-50 text-red-800 ring-red-600/20",
  team: "bg-blue-50 text-blue-800 ring-blue-600/20",
  teamAlt: "bg-violet-50 text-violet-800 ring-violet-600/20",
  neutral: "bg-zinc-100 text-zinc-700 ring-zinc-500/15",
};

export function Badge({
  variant = "neutral",
  className = "",
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  variant?: keyof typeof variants;
}) {
  const v = variants[variant] ?? variants.neutral;
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${v} ${className}`}
      {...props}
    />
  );
}
