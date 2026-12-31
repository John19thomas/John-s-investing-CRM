import { format, formatDistanceToNow, parseISO } from "date-fns";
import { ArrowLeft, ExternalLink, FileText, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { useMemo } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import {
  Card,
  CardHeader,
  Delta,
  PillButton,
  Skeleton,
  StatTile,
} from "@/components/app/primitives";
import {
  CheatsheetCard,
  Financials,
  KeyMetrics,
  Presentation,
  SectionTitle,
  Sources,
  Valuation,
} from "@/components/holdings/CompanyResearch";
import { CompanyLogo } from "@/components/holdings/CompanyLogo";
import { Markdown } from "@/components/holdings/Markdown";
import { statsBySymbol } from "@/components/holdings/positions";
import { formatHoldingPeriod } from "@shared/performance";
import {
  isRunning,
  useFinancials,
  useHoldings,
  useLiveQuotes,
  useProfiles,
  useResearchCompany,
  useTransactions,
  useWriteMemo,
} from "@/data/hooks";
import { useRepo } from "@/data/RepoContext";
import {
  invested,
  marketValue,
  pnl,
  pnlPct,
  type CompanyProfile,
  type FinancialPeriod,
  type Holding,
} from "@/data/types";
import { money, moneyCompact, moneyMillions, multiple, pct, qty, signedMoney } from "@/lib/format";

export default function HoldingPage() {
  const { symbol: raw } = useParams();
  const symbol = decodeURIComponent(raw ?? "");
  const { base } = useRepo();
  const india = useHoldings("india");
  const global = useHoldings("revolut");
  const profiles = useProfiles();

  const inIndia = (india.data ?? []).filter((h) => h.symbol === symbol);
  const inGlobal = (global.data ?? []).filter((h) => h.symbol === symbol);
  const scope = inIndia.length ? "india" : "revolut";
  const lots = inIndia.length ? inIndia : inGlobal;
  const txns = useTransactions(scope);
  useLiveQuotes(scope);

  const holding: Holding | null = useMemo(() => {
    if (!lots.length) return null;
    const q = lots.reduce((a, h) => a + h.quantity, 0);
    const cost = lots.reduce((a, h) => a + invested(h), 0);
    return { ...lots[0]!, quantity: q, avgPrice: q ? cost / q : 0 };
  }, [lots]);

  const profile = (profiles.data ?? []).find((p) => p.symbol === symbol) ?? null;
  const fin = useFinancials(holding ? symbol : null, profile?.researchedAt ?? null);
  const stats = useMemo(
    () =>
      holding
        ? statsBySymbol(
            [holding],
            (txns.data ?? []).filter((t) => t.symbol === symbol),
          )
        : null,
    [holding, txns.data, symbol],
  );
  const s = stats?.get(symbol) ?? null;

  const back = scope === "india" ? `${base}/india` : `${base}/revolut`;
  const backLabel = scope === "india" ? "India equities" : "Global equities";

  if (india.isLoading || global.isLoading) return <Skeleton className="h-[480px]" />;
  if (!holding) {
    return (
      <div className="py-20">
        <p className="text-ink-2">{symbol} isn't in your current holdings.</p>
        <Link to={`${base}/india`} className="mt-4 inline-block underline underline-offset-2">
          Back to holdings
        </Link>
      </div>
    );
  }

  const name = profile?.name ?? holding.name ?? symbol;
  const v = marketValue(holding);
  const ccy = holding.currency;
  const noTrades = !s || s.tradedQuantity === 0;
  const tradeHint =
    scope === "india"
      ? "Import your Zerodha tradebook on the India page to see this."
      : "Sync Trading 212 or re-import your Revolut statement to see this.";

  return (
    <div className="space-y-10 pb-20">
      <Link
        to={back}
        className="inline-flex items-center gap-1.5 text-[14px] text-ink-3 hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> {backLabel}
      </Link>

      {/* Header */}
      <header className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-5">
          <CompanyLogo name={name} website={profile?.website} size={72} />
          <div className="min-w-0">
            <h1 className="font-display text-[36px] sm:text-[64px]">{name}</h1>
            <p className="mt-1 text-[14px] text-ink-3">
              {[
                holding.source === "kite_mf" ? "Mutual fund" : symbol,
                holding.exchange,
                profile?.sector,
                profile?.country,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {profile?.oneLiner && (
              <p className="font-serif mt-4 max-w-2xl text-[21px] leading-snug text-ink-2">
                {profile.oneLiner}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14px]">
              {profile?.website && (
                <a
                  href={`https://${profile.website}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline underline-offset-2"
                >
                  {profile.website} <ExternalLink className="size-3" aria-hidden />
                </a>
              )}
              {profile?.irUrl && (
                <a
                  href={profile.irUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline underline-offset-2"
                >
                  Investor relations <ExternalLink className="size-3" aria-hidden />
                </a>
              )}
            </div>
          </div>
        </div>
        <ResearchButton holding={holding} profile={profile} name={name} />
      </header>

      {/* Position */}
      <section>
        <SectionTitle>Your position</SectionTitle>
        <Card className="grid grid-cols-2 divide-line max-lg:[&>*]:border-b lg:grid-cols-4 lg:divide-x">
          <StatTile
            label="Value"
            value={moneyCompact(v ?? invested(holding), ccy)}
            sub={<span className="tabular text-ink-3">{qty(holding.quantity)} units</span>}
          />
          <StatTile
            label="Blended entry price"
            value={money(holding.avgPrice, ccy)}
            sub={
              <span className="tabular text-ink-3">Last price {money(holding.lastPrice, ccy)}</span>
            }
          />
          <StatTile
            label="Return"
            value={<Delta value={pnlPct(holding)}>{pct(pnlPct(holding), 1)}</Delta>}
            sub={<Delta value={pnl(holding)}>{signedMoney(pnl(holding), ccy, true)}</Delta>}
          />
          <StatTile
            label="XIRR"
            value={
              s?.xirr != null ? (
                <Delta value={s.xirr}>{pct(s.xirr * 100, 1)}</Delta>
              ) : (
                <span className="text-ink-3">—</span>
              )
            }
            sub={
              <span className="text-ink-3">
                {noTrades
                  ? "Needs trade history"
                  : !s?.complete
                    ? `Trades cover ${qty(s!.tradedQuantity)} of ${qty(holding.quantity)} units`
                    : "Annualised, incl. dividends"}
              </span>
            }
          />
          <StatTile
            label="Held since"
            value={s?.heldSince ? format(parseISO(s.heldSince), "MMM yyyy") : "—"}
            sub={
              <span className="text-ink-3">
                {s?.heldSince ? "Oldest lot still held" : "Needs trade history"}
              </span>
            }
          />
          <StatTile
            label="Average holding period"
            value={formatHoldingPeriod(s?.avgHoldingDays ?? null)}
            sub={<span className="text-ink-3">Weighted by units held</span>}
          />
          <StatTile
            label="Cost basis"
            value={moneyCompact(invested(holding), ccy)}
            sub={<span className="text-ink-3">Units × blended entry</span>}
          />
          <StatTile
            label="Dividends"
            value={s && s.dividends ? moneyCompact(s.dividends, ccy) : "—"}
            sub={
              <span className="text-ink-3">
                {scope === "india" ? "Not in Zerodha tradebook" : "From your broker, before tax"}
              </span>
            }
          />
        </Card>
        {noTrades && (
          <p className="mt-3 text-[14px] text-ink-3">Holding period and XIRR: {tradeHint}</p>
        )}
      </section>

      {/* About + presentation + valuation */}
      {profile?.researchStatus === "done" ? (
        <>
          {!profile.isFund && (
            <KeyMetrics profile={profile} holding={holding} periods={fin.data ?? []} />
          )}
          {!profile.isFund && <CheatsheetCard profile={profile} />}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="About" />
              <p className="px-5 pt-3 pb-6 text-[15px] leading-relaxed text-ink-2 sm:px-6">
                {profile.description ?? "—"}
              </p>
              {!profile.isFund && <Presentation profile={profile} />}
            </Card>
            {!profile.isFund && (
              <Valuation profile={profile} holding={holding} periods={fin.data ?? []} />
            )}
          </div>
          {!profile.isFund && (
            <Financials periods={fin.data ?? []} loading={fin.isLoading} profile={profile} />
          )}
          {!profile.isFund && <Memo profile={profile} symbol={symbol} />}
          <Sources profile={profile} />
        </>
      ) : (
        <Card>
          <div className="px-6 py-10 text-center">
            <h2 className="text-[18px] font-medium tracking-tight">No research yet</h2>
            <p className="mx-auto mt-2 max-w-lg text-[15px] text-ink-2">
              Claude searches the company's investor-relations site and filings for a description,
              the latest investor presentation, three years of financials and valuation data. It
              takes 1–3 minutes.
            </p>
            {profile?.researchStatus === "error" && (
              <p className="mx-auto mt-3 max-w-lg text-[14px] text-loss">
                Last attempt failed: {profile.researchError}
              </p>
            )}
            <div className="mt-6 flex justify-center">
              <ResearchButton holding={holding} profile={profile} name={name} />
            </div>
          </div>
        </Card>
      )}

      <Trades
        symbol={symbol}
        txns={(txns.data ?? []).filter((t) => t.symbol === symbol)}
        ccy={ccy}
      />
    </div>
  );
}

function ResearchButton({
  holding,
  profile,
  name,
}: {
  holding: Holding;
  profile: CompanyProfile | null;
  name: string;
}) {
  const research = useResearchCompany();
  const running = !!profile && isRunning(profile.researchStatus, profile.researchStartedAt);
  if (running || research.isPending) {
    return (
      <span className="inline-flex items-center gap-2 text-[14px] text-ink-2">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Researching… usually 1–3 minutes
      </span>
    );
  }
  return (
    <PillButton
      variant={profile?.researchStatus === "done" ? "outline" : "solid"}
      onClick={() =>
        research.mutate(
          { symbol: holding.symbol, name, exchange: holding.exchange },
          {
            onSuccess: () =>
              toast.message("Research started", {
                description: "This page updates when it's done.",
              }),
            onError: (e) => toast.error("Couldn't start research", { description: e.message }),
          },
        )
      }
    >
      {profile?.researchStatus === "done" ? (
        <>
          <RefreshCw className="size-4" aria-hidden /> Refresh research
        </>
      ) : (
        <>
          <Sparkles className="size-4" aria-hidden /> Research with Claude
        </>
      )}
    </PillButton>
  );
}

function Memo({ profile, symbol }: { profile: CompanyProfile; symbol: string }) {
  const write = useWriteMemo();
  const running = isRunning(profile.memoStatus, profile.memoStartedAt) || write.isPending;
  const start = () =>
    write.mutate(symbol, {
      onSuccess: () => toast.message("Writing the memo", { description: "Usually 1–2 minutes." }),
      onError: (e) => toast.error("Couldn't start the memo", { description: e.message }),
    });
  return (
    <section>
      <div className="mb-4 flex items-end justify-between gap-4">
        <SectionTitle>Investment memo</SectionTitle>
        {profile.memo && !running && (
          <button
            type="button"
            onClick={start}
            className="mb-4 text-[14px] text-ink-3 underline underline-offset-2 hover:text-ink"
          >
            Rewrite
          </button>
        )}
      </div>
      <Card>
        <div className="px-6 py-7 sm:px-10 sm:py-10">
          {running ? (
            <p className="flex items-center gap-2 text-[15px] text-ink-2">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Claude is writing the memo
              from the research and your position…
            </p>
          ) : profile.memo ? (
            <>
              <div className="max-w-3xl">
                <Markdown>{profile.memo}</Markdown>
              </div>
              {profile.memoAt && (
                <p className="mt-8 text-[13px] text-ink-3">
                  Written {formatDistanceToNow(new Date(profile.memoAt), { addSuffix: true })}. Your
                  own analysis aid, not investment advice.
                </p>
              )}
            </>
          ) : (
            <div className="text-center">
              <p className="mx-auto max-w-lg text-[15px] text-ink-2">
                A structured memo on why you hold this: business, financials, valuation, moat, risks
                and a position view, written from the research above and your actual entry price and
                returns.
              </p>
              {profile.memoStatus === "error" && (
                <p className="mt-3 text-[14px] text-loss">
                  Last attempt failed: {profile.memoError}
                </p>
              )}
              <div className="mt-6 flex justify-center">
                <PillButton onClick={start}>
                  <Sparkles className="size-4" aria-hidden /> Write memo
                </PillButton>
              </div>
            </div>
          )}
        </div>
      </Card>
    </section>
  );
}

function Trades({
  txns,
  ccy,
}: {
  symbol: string;
  txns: { date: string; side: string; quantity: number; price: number; amount: number | null }[];
  ccy: string;
}) {
  if (!txns.length) return null;
  return (
    <section>
      <SectionTitle>Trades</SectionTitle>
      <Card className="overflow-hidden">
        <div className="max-h-80 overflow-y-auto">
          <table className="tabular w-full text-[14px]">
            <thead className="sticky top-0 border-b border-line bg-surface text-[12px] text-ink-3">
              <tr>
                <th className="py-2.5 pr-3 pl-6 text-left font-medium">Date</th>
                <th className="px-3 text-left font-medium">Type</th>
                <th className="px-3 text-right font-medium">Units</th>
                <th className="py-2.5 pr-6 pl-3 text-right font-medium">Price / amount</th>
              </tr>
            </thead>
            <tbody>
              {[...txns].reverse().map((t, i) => (
                <tr key={i} className="border-b border-line/70 last:border-0">
                  <td className="py-2 pr-3 pl-6">{format(parseISO(t.date), "d MMM yyyy")}</td>
                  <td className="px-3 capitalize">{t.side}</td>
                  <td className="px-3 text-right">
                    {t.side === "dividend" ? "—" : qty(t.quantity)}
                  </td>
                  <td className="py-2 pr-6 pl-3 text-right">
                    {t.side === "dividend"
                      ? money(t.amount, ccy)
                      : t.side === "split"
                        ? "—"
                        : money(t.price, ccy)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </section>
  );
}
