import { Link } from "react-router";
import { cn } from "@/lib/utils";

/** Tile mark in the site palette: the theme accent and ink. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-6 shrink-0 grid-cols-2 gap-[3px]", className)}>
      <span className="rounded-[3px] bg-brand" />
      <span className="rounded-[3px] bg-ink/80" />
      <span className="rounded-[3px] bg-ink/35" />
      <span className="rounded-full bg-brand/60" />
    </span>
  );
}

export function Wordmark({ to = "/", className }: { to?: string; className?: string }) {
  return (
    <Link
      to={to}
      className={cn("inline-flex items-center gap-3 whitespace-nowrap", className)}
      aria-label="JT's investing dashboard, home"
    >
      <BrandMark className="size-5 gap-[2px]" />
      <span className="text-[14px] font-bold tracking-[0.22em] uppercase">
        JT<span className="max-[420px]:hidden"> · Investing</span>
      </span>
    </Link>
  );
}
