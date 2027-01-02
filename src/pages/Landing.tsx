import { formatDistanceToNowStrict } from "date-fns";
import { ArrowRight } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { useAuth } from "@/auth/AuthContext";
import { Wordmark } from "@/components/app/Wordmark";
import { usePortfolio } from "@/components/landing/data";
import { PipelineWindow } from "@/components/landing/PipelineWindow";
import { PortfolioWindow } from "@/components/landing/PortfolioWindow";
import { PublicShell } from "@/components/landing/PublicShell";

// Open to everyone. White CRM-style page: centred headline · the live pipeline as a product
// window · the public markets tracker below. Copy uses no commas or full stops; "·" separates.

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

  // Links such as /#portfolio: scroll once the content above has its real height.
  const { hash } = useLocation();
  const loaded = !q.isLoading;
  useEffect(() => {
    if (hash && loaded) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, loaded]);

  return (
    <PublicShell>
      <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-6 px-5 sm:px-10">
          <Wordmark />
          <nav className="ml-auto flex items-center gap-5 text-[14px] font-medium text-ink-2 sm:gap-7">
            <a href="#pipeline" className="hover:text-ink">
              Pipeline
            </a>
            <a href="#portfolio" className="hover:text-ink">
              Public markets
            </a>
            {session && (
              <Link
                to="/app/india"
                className="rounded-[8px] bg-ink px-3.5 py-2 text-white hover:bg-ink/85 max-sm:hidden"
              >
                Open dashboard
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] border-line min-[1400px]:border-x min-[1400px]:border-dashed">
        <section className="px-5 pt-14 pb-10 text-center sm:px-10 sm:pt-16 sm:pb-12">
          <h1 className="mx-auto max-w-[20ch] text-[44px] leading-[1.02] font-semibold tracking-[-0.045em] text-balance sm:text-[72px]">
            Every company <br />I track in one place
          </h1>
          <p className="mx-auto mt-6 max-w-[46ch] text-[17px] leading-relaxed text-ink-2 sm:text-[19px]">
            A startup pipeline across India and Europe with my public markets portfolio alongside
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href="#pipeline"
              className="group inline-flex items-center gap-2 rounded-[10px] bg-ink px-5 py-3 text-[15px] font-medium text-white hover:bg-ink/85"
            >
              Explore the pipeline
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </a>
            <a
              href="#portfolio"
              className="inline-flex items-center rounded-[10px] border border-line bg-white px-5 py-3 text-[15px] font-medium hover:bg-paper-2"
            >
              See public markets
            </a>
          </div>
        </section>

        <section id="pipeline" className="dot-grid scroll-mt-16 border-y border-line">
          <div className="px-3 py-6 sm:px-10 sm:py-12">
            <h2 className="sr-only">Startup pipeline</h2>
            <PipelineWindow data={d} loading={q.isLoading} />
          </div>
        </section>

        <section
          id="portfolio"
          className="scroll-mt-16 px-5 pt-20 pb-10 sm:px-10 sm:pt-32 sm:pb-14"
        >
          <h2 className="max-w-[18ch] text-[34px] leading-[1.05] font-semibold tracking-[-0.04em] text-balance sm:text-[56px]">
            Public markets <Muted>split between India and global</Muted>
          </h2>
          <p className="mt-5 text-[15px] text-ink-2">
            {pricesAt
              ? `Live prices · last quote ${formatDistanceToNowStrict(new Date(pricesAt), { addSuffix: true })}`
              : "Live prices"}{" "}
            · open any company for its research
          </p>
        </section>
        <section className="dot-grid border-y border-line px-3 py-6 sm:px-10 sm:py-12">
          <PortfolioWindow data={d} loading={q.isLoading} />
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1320px] flex-col gap-2 px-5 py-8 text-[13px] text-ink-3 sm:flex-row sm:justify-between sm:px-10">
        <span>Prices from Yahoo Finance and Kite</span>
        <span>Not investment advice · © John Thomas</span>
      </footer>
    </PublicShell>
  );
}

const Muted = ({ children }: { children: ReactNode }) => (
  <span className="text-ink-3">{children}</span>
);
