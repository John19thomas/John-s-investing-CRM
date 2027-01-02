import { Link } from "react-router";
import { cn } from "@/lib/utils";

/** The brand mark shared with JT's Venture Desk: a white dot, serif name, last word in italics. */
export function Wordmark({ to = "/", className }: { to?: string; className?: string }) {
  return (
    <Link
      to={to}
      className={cn(
        "font-serif inline-flex items-center gap-2.5 text-[24px] leading-none tracking-[0.01em] whitespace-nowrap",
        className,
      )}
      aria-label="JT's Investing Desk, home"
    >
      <span
        aria-hidden
        className="mx-1 size-2.5 rounded-full bg-ink shadow-[0_0_0_4px_rgba(255,255,255,0.18)]"
      />
      <span>
        JT's Investing <em>Desk</em>
      </span>
    </Link>
  );
}
