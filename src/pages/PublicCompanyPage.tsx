import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { Link, useParams } from "react-router";
import {
  Card,
  CardHeader,
  Delta,
  PillButton,
  Skeleton,
  StatTile,
} from "@/components/app/primitives";
import { Wordmark } from "@/components/app/Wordmark";
import { CompanyLogo } from "@/components/holdings/CompanyLogo";
import {
  CheatsheetCard,
  Financials,
  KeyMetrics,
  Presentation,
  Sources,
  Valuation,
} from "@/components/holdings/CompanyResearch";
import { PublicShell } from "@/components/landing/PublicShell";
import { toPeriod, toProfile } from "@/data/liveRepo";
import { pct } from "@/lib/format";
import { supabase } from "@/lib/supabase";

type Payload = {
  holding: {
    name: string;
    segment: "india" | "global";
    segmentWeightPct: number | null;
    dayChangePct: number | null;
    returnPct: number | null;
  } | null;
  price: { last: number | null; currency: string } | null;
  exchange: string | null;
  profile: Parameters<typeof toProfile>[0] | null;
  financials: Parameters<typeof toPeriod>[0][];
};

/** A listed holding as anyone can see it: percentages and published research, never amounts. */
export default function PublicCompanyPage() {
  const { symbol = "" } = useParams();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [symbol]);
  const q = useQuery({
    queryKey: ["public-company", symbol],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<Payload>(
        `public-portfolio?symbol=${encodeURIComponent(symbol)}`,
        { method: "GET" },
      );
      if (error) throw error;
      return data!;
    },
    staleTime: 60_000,
    retry: 1,
  });
  const d = q.data;
  const profile = d?.profile?.research_status === "done" ? toProfile(d.profile) : null;
  const periods = (d?.financials ?? []).map(toPeriod);
  const name = d?.holding?.name ?? profile?.name ?? symbol;
  const priced = { lastPrice: d?.price?.last ?? null, currency: d?.price?.currency ?? "USD" };
  const book = d?.holding?.segment === "india" ? "India equities" : "Global equities";

  return (
    <PublicShell>
      <header className="mx-auto flex h-20 max-w-[1320px] items-center px-5 sm:px-10">
        <Wordmark to="/" />
      </header>
      <main className="mx-auto max-w-[1320px] space-y-10 px-5 pt-6 pb-20 sm:px-10">
        <Link
          to="/#portfolio"
          className="inline-flex items-center gap-1.5 text-[14px] text-ink-3 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden /> Public markets
        </Link>
        {q.isLoading ? (
          <Skeleton className="h-[480px]" />
        ) : !d?.holding ? (
          <div className="space-y-5 py-10">
            <p className="text-ink-2">
              {q.isError
                ? "This company couldn't be loaded. It may no longer be in the portfolio."
                : `${symbol} isn't in the current portfolio.`}
            </p>
            {q.isError && <PillButton onClick={() => void q.refetch()}>Try again</PillButton>}
          </div>
        ) : (
          <>
            <header className="flex items-start gap-5">
              <CompanyLogo name={name} website={profile?.website} size={72} />
              <div className="min-w-0">
                <h1 className="font-display text-[36px] sm:text-[64px]">{name}</h1>
                <p className="mt-1 text-[14px] text-ink-3">
                  {[symbol, d.exchange, profile?.sector, profile?.country]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {profile?.oneLiner && (
                  <p className="font-serif mt-4 max-w-2xl text-[21px] leading-snug text-ink-2">
                    {profile.oneLiner}
                  </p>
                )}
              </div>
            </header>
            <Card className="grid divide-line max-sm:divide-y sm:grid-cols-3 sm:divide-x">
              <StatTile
                label={`Weight in ${book}`}
                value={pct(d.holding.segmentWeightPct, 1, false)}
              />
              <StatTile
                label="Today"
                value={
                  <Delta value={d.holding.dayChangePct}>{pct(d.holding.dayChangePct, 1)}</Delta>
                }
              />
              <StatTile
                label="Return on cost"
                value={<Delta value={d.holding.returnPct}>{pct(d.holding.returnPct, 1)}</Delta>}
              />
            </Card>
            {profile ? (
              <>
                {!profile.isFund && (
                  <KeyMetrics profile={profile} holding={priced} periods={periods} />
                )}
                {!profile.isFund && profile.cheatsheet && <CheatsheetCard profile={profile} />}
                <div className="grid gap-6 lg:grid-cols-3">
                  <Card className="lg:col-span-2">
                    <CardHeader title="About" />
                    <p className="px-5 pt-3 pb-6 text-[15px] leading-relaxed text-ink-2 sm:px-6">
                      {profile.description ?? "—"}
                    </p>
                    {!profile.isFund && <Presentation profile={profile} />}
                  </Card>
                  {!profile.isFund && (
                    <Valuation profile={profile} holding={priced} periods={periods} />
                  )}
                </div>
                {!profile.isFund && periods.length > 0 && (
                  <Financials periods={periods} loading={false} profile={profile} />
                )}
                <Sources profile={profile} />
              </>
            ) : (
              <p className="text-[15px] text-ink-3">No research published for this company yet.</p>
            )}
          </>
        )}
      </main>
    </PublicShell>
  );
}
