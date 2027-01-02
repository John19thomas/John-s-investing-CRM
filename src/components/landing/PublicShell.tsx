import type { ReactNode } from "react";

/** Frame for the pages anyone can read. Same royal green theme as the dashboard. */
export function PublicShell({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh text-ink">{children}</div>;
}
