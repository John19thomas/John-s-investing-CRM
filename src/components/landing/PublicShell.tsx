import type { ReactNode } from "react";

/** Light theme for the pages anyone can read. The owner's dashboard keeps the dark green theme. */
export function PublicShell({ children }: { children: ReactNode }) {
  return <div className="theme-light min-h-dvh bg-paper text-ink">{children}</div>;
}
