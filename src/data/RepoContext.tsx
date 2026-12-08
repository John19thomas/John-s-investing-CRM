import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Repo } from "./types";

type RepoCtx = { repo: Repo; base: "/app" };

const Ctx = createContext<RepoCtx | null>(null);

export function RepoProvider({ children }: { mode?: "live"; children: ReactNode }) {
  const [repo, setRepo] = useState<Repo | null>(null);
  useEffect(() => {
    let alive = true;
    void import("./liveRepo").then((m) => alive && setRepo(m.liveRepo));
    return () => {
      alive = false;
    };
  }, []);
  if (!repo) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <div className="size-5 animate-spin rounded-full border-2 border-ink/15 border-t-ink" />
      </div>
    );
  }
  return <Ctx.Provider value={{ repo, base: "/app" }}>{children}</Ctx.Provider>;
}

export function useRepo() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useRepo must be used inside <RepoProvider>");
  return ctx;
}
