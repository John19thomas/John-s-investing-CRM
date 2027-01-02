import { format } from "date-fns";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { useAuth } from "@/auth/AuthContext";
import { Wordmark } from "@/components/app/Wordmark";
import { usePortfolio, type Region } from "@/components/landing/data";
import { Pipeline } from "@/components/landing/Pipeline";
import { PortfolioWindow } from "@/components/landing/PortfolioWindow";
import { PublicShell } from "@/components/landing/PublicShell";
import { cn } from "@/lib/utils";

// Open to everyone. Laid out like JT's Venture Desk: logo and pill tabs · serif headline ·
// startup write-ups for India or Europe · public markets below.

const TABS = [
  { hash: "#india", label: "India" },
  { hash: "#europe", label: "Europe" },
  { hash: "#portfolio", label: "Public markets" },
] as const;

export default function Landing() {
  const { session } = useAuth();
  const q = usePortfolio(!!session);
  const d = q.data && !q.data.empty ? q.data : null;
  const pricesAt =
    (d?.segments ?? [])
      .map((s) => s.pricesAt)
      .filter((x): x is string => !!x)
      .sort()
      .at(-1) ?? null;

  const { hash, key } = useLocation();
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<Region>(hash === "#europe" ? "europe" : "india");
  if (hash === "#india" && region !== "india") setRegion("india");
  if (hash === "#europe" && region !== "europe") setRegion("europe");

  // Scroll once the content above has its real height. "key" changes on every tab click.
  const loaded = !q.isLoading;
  useEffect(() => {
    if (!hash || !loaded) return;
    const id = hash === "#portfolio" ? "portfolio" : "pipeline";
    document.getElementById(id)?.scrollIntoView();
  }, [hash, key, loaded]);

  const active = hash || "#india";

  return (
    <PublicShell>
      <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3.5 sm:px-7">
          <Wordmark />
          <nav
            aria-label="Sections"
            className="flex gap-1 rounded-full border border-line p-1 max-sm:order-2 max-sm:w-full"
          >
            {TABS.map((t) => (
              <Link
                key={t.hash}
                to={t.hash}
                className={cn(
                  "rounded-full px-4 py-1.5 text-center text-[14px] font-medium whitespace-nowrap max-sm:flex-1",
                  active === t.hash ? "bg-ink text-paper" : "text-ink-2 hover:text-ink",
                )}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 max-lg:order-3 max-lg:w-full">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search startups and backers"
              aria-label="Search startups and backers"
              className="w-full rounded-[10px] border border-line bg-ink/[0.04] px-3 py-2 text-[16px] outline-none placeholder:text-ink-3 focus:border-ink sm:text-[15px] lg:w-[260px]"
            />
            {session && (
              <Link
                to="/app/india"
                className="rounded-full border border-ink/25 px-4 py-2 text-[14px] font-medium whitespace-nowrap hover:border-ink"
              >
                Dashboard
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-4 pb-16 sm:px-7">
        <section className="pt-11 pb-8">
          <p className="label-caps">JT's Investing Desk</p>
          <h1 className="font-serif mt-2.5 max-w-[22ch] text-[clamp(40px,6vw,68px)] leading-[1.02] tracking-[-0.01em] text-balance">
            Exciting companies I track and my public markets portfolio
          </h1>
        </section>

        <section
          id="pipeline"
          className="scroll-mt-36 border-t border-line pt-8 lg:scroll-mt-[72px]"
        >
          <Pipeline key={region} region={region} query={query} data={d} loading={q.isLoading} />
          <p className="mt-5 text-[12px] text-ink-3">
            My own views · company facts and rounds as reported publicly
          </p>
        </section>

        <section
          id="portfolio"
          className="mt-16 scroll-mt-36 border-t border-line pt-8 lg:scroll-mt-[72px]"
        >
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-serif text-[30px] leading-tight">Public markets</h2>
            {pricesAt && (
              <p className="text-[13px] text-ink-3">
                Prices as of {format(new Date(pricesAt), "d MMM yyyy")}
              </p>
            )}
          </div>
          <PortfolioWindow data={d} loading={q.isLoading} />
        </section>
      </main>

      <footer className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-line px-4 py-4.5 text-[12px] text-ink-3 sm:px-7">
        <span>Prices from Yahoo Finance and Kite</span>
        <span>Not investment advice · © John Thomas</span>
      </footer>
    </PublicShell>
  );
}
