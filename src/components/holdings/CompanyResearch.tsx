// Published research on a listed company: shared by the signed-in holding page and the public
// company page, so nothing here may depend on position sizes.
import { formatDistanceToNow } from "date-fns";
import { ExternalLink, FileText } from "lucide-react";
import { Card, CardHeader, Skeleton, StatTile } from "@/components/app/primitives";
import type { CompanyProfile, FinancialPeriod, Holding } from "@/data/types";
import { moneyMillions, multiple, pct } from "@/lib/format";

type Priced = Pick<Holding, "lastPrice" | "currency">;

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="label-caps mb-5 text-brand">{children}</h2>;
}

export function Presentation({ profile }: { profile: CompanyProfile }) {
  const p = profile.presentation;
  if (!p.url && !p.title) return null;
  return (
    <a
      href={p.url ?? undefined}
      target="_blank"
      rel="noreferrer"
      className="mx-5 mb-6 flex items-center gap-4 rounded-sm border border-line px-4 py-4 transition-colors hover:bg-paper-2 sm:mx-6"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-ink text-paper">
        <FileText className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] text-ink-3">Latest investor presentation</span>
        <span className="block truncate font-medium">{p.title ?? "Investor presentation"}</span>
        {p.date && <span className="block text-[13px] text-ink-3">{p.date}</span>}
      </span>
      <ExternalLink className="size-4 shrink-0 text-ink-3" aria-hidden />
    </a>
  );
}

/** Live market cap when the share count and price share a currency; otherwise as researched. */
export function marketCap(profile: CompanyProfile, holding: Priced) {
  const live =
    profile.sharesOutM != null &&
    holding.lastPrice != null &&
    profile.reportingCurrency === holding.currency;
  return { live, value: live ? profile.sharesOutM! * holding.lastPrice! : profile.marketCapM };
}

export function KeyMetrics({
  profile,
  holding,
  periods,
}: {
  profile: CompanyProfile;
  holding: Priced;
  periods: FinancialPeriod[];
}) {
  const ccy = profile.reportingCurrency;
  const quarter = periods.filter((p) => p.type === "quarter").at(-1) ?? null;
  // Fall back to the latest quarter when no annual or TTM figures were researched.
  const annual = latestPeriod(periods);
  const latest = annual ?? quarter;
  const mcap = marketCap(profile, holding);
  const m = (x: number | null | undefined) => moneyMillions(x ?? null, ccy);
  const margin = (x: number | null | undefined, rev: number | null | undefined) =>
    x != null && rev ? `${pct((x / rev) * 100, 1, false)} margin` : null;
  const on = latest ? latest.label : null;
  const tiles: { label: string; value: string; sub: string | null }[] = [
    {
      label: "Revenue",
      value: m(latest?.revenue),
      sub:
        [
          on,
          latest?.revenueYoyPct != null ? `${pct(latest.revenueYoyPct, 1)} YoY` : null,
          annual && quarter?.revenue != null ? `${quarter.label}: ${m(quarter.revenue)}` : null,
        ]
          .filter(Boolean)
          .join(" · ") || null,
    },
    {
      label: "ARR",
      value: profile.arr ? m(profile.arr.valueM) : "—",
      sub: profile.arr
        ? [profile.arr.label, profile.arr.asOf].filter(Boolean).join(" · ")
        : "Not disclosed by the company",
    },
    {
      label: "Gross margin",
      value: latest?.grossMarginPct != null ? pct(latest.grossMarginPct, 1, false) : "—",
      sub:
        latest?.grossMarginPct != null
          ? [
              on,
              annual && quarter?.grossMarginPct != null
                ? `${quarter.label}: ${pct(quarter.grossMarginPct, 1, false)}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")
          : "Not meaningful or not reported",
    },
    {
      label: "EBITDA",
      value: m(latest?.ebitda),
      sub: [on, margin(latest?.ebitda, latest?.revenue)].filter(Boolean).join(" · ") || null,
    },
    {
      label: "Free cash flow",
      value: m(latest?.fcf),
      sub: [on, "CFO − capex", margin(latest?.fcf, latest?.revenue)].filter(Boolean).join(" · "),
    },
    {
      label: "Market cap",
      value: m(mcap.value),
      sub: mcap.live
        ? "Live price × shares outstanding"
        : profile.valuationAsOf
          ? `As of ${profile.valuationAsOf}`
          : null,
    },
  ];
  return (
    <section>
      <SectionTitle>Key numbers</SectionTitle>
      <Card className="grid grid-cols-2 divide-line sm:grid-cols-3 lg:grid-cols-6 max-lg:[&>*]:border-b lg:divide-x">
        {tiles.map((t) => (
          <StatTile
            key={t.label}
            label={t.label}
            value={<span className="tabular">{t.value}</span>}
            sub={t.sub ? <span className="text-ink-3">{t.sub}</span> : undefined}
          />
        ))}
      </Card>
    </section>
  );
}

export function CheatsheetCard({ profile }: { profile: CompanyProfile }) {
  const c = profile.cheatsheet;
  const p = profile.presentation;
  const blocks: [string, string[]][] = c
    ? [
        ["Highlights", c.highlights],
        ["Management commentary", c.managementCommentary],
        ["Guidance", c.guidance],
        ["Product launches", c.productLaunches],
        ["Other updates", c.otherUpdates],
      ]
    : [];
  return (
    <section>
      <SectionTitle>Quarterly cheatsheet</SectionTitle>
      <Card>
        {!c ? (
          <p className="px-6 py-8 text-[15px] text-ink-2">
            No cheatsheet yet. It's written from the latest results, earnings call and investor
            presentation the next time this company is researched (automatically after each
            quarterly result, or use Refresh research above).
          </p>
        ) : (
          <>
            <div className="flex flex-col gap-4 border-b border-line px-6 py-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="max-w-3xl">
                <p className="text-[13px] text-ink-3">
                  {[c.period, c.resultsDate && `results ${c.resultsDate}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="mt-2 text-[19px] leading-snug font-medium tracking-tight">
                  {c.headline}
                </p>
              </div>
              {p.url && (
                <a
                  href={p.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-2 rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-paper hover:opacity-85"
                >
                  <FileText className="size-4" aria-hidden /> Investor presentation
                </a>
              )}
            </div>
            <div className="grid gap-x-10 gap-y-7 px-6 py-6 md:grid-cols-2">
              {blocks
                .filter(([, xs]) => xs.length > 0)
                .map(([title, xs]) => (
                  <div key={title}>
                    <h3 className="text-[13px] font-medium text-ink-3">{title}</h3>
                    <ul className="mt-2.5 space-y-2 text-[14px] leading-relaxed text-ink-2">
                      {xs.map((x, i) => (
                        <li key={i} className="flex gap-2.5">
                          <span className="mt-[9px] size-1 shrink-0 rounded-full bg-ink-3" />
                          <span>{x}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </>
        )}
        <p className="border-t border-line px-6 py-3 text-[12px] text-ink-3">
          {[
            "Written by Claude from the latest results",
            profile.nextEarningsDate && `next results ${profile.nextEarningsDate}`,
            profile.researchedAt &&
              `updated ${formatDistanceToNow(new Date(profile.researchedAt), { addSuffix: true })}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </Card>
    </section>
  );
}

export function latestPeriod(periods: FinancialPeriod[]) {
  return (
    [...periods].reverse().find((p) => p.type === "ttm") ??
    periods.filter((p) => p.type === "annual").at(-1) ??
    null
  );
}

export function Valuation({
  profile,
  holding,
  periods,
}: {
  profile: CompanyProfile;
  holding: Priced;
  periods: FinancialPeriod[];
}) {
  const latest = latestPeriod(periods);
  const { live, value: mcap } = marketCap(profile, holding);
  const ev = mcap != null ? mcap + (profile.netDebtM ?? 0) : null;
  const r = (a: number | null, b: number | null | undefined) =>
    a != null && b != null && b > 0 ? a / b : null;
  const rows: [string, string][] = [
    ["Market cap", moneyMillions(mcap, profile.reportingCurrency)],
    ["Net debt (cash)", moneyMillions(profile.netDebtM, profile.reportingCurrency)],
    ["Enterprise value", moneyMillions(ev, profile.reportingCurrency)],
    ["P/E", multiple(r(mcap, latest?.netIncome))],
    ["EV / EBITDA", multiple(r(ev, latest?.ebitda))],
    ["EV / Sales", multiple(r(ev, latest?.revenue))],
    ["P / FCF", multiple(r(mcap, latest?.fcf))],
    ["FCF yield", latest?.fcf != null && mcap ? pct((latest.fcf / mcap) * 100, 1, false) : "—"],
  ];
  return (
    <Card>
      <CardHeader
        title="Valuation"
        sub={
          latest
            ? `On ${latest.label} · ${live ? "live price" : `as of ${profile.valuationAsOf ?? "research date"}`}`
            : "No financials"
        }
      />
      <dl className="tabular px-5 pt-3 pb-5 text-[14px] sm:px-6">
        {rows.map(([k, val]) => (
          <div
            key={k}
            className="flex justify-between border-b border-line/70 py-2.5 last:border-0"
          >
            <dt className="text-ink-3">{k}</dt>
            <dd className="font-medium">{val}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function Financials({
  periods,
  loading,
  profile,
}: {
  periods: FinancialPeriod[];
  loading: boolean;
  profile: CompanyProfile;
}) {
  const ccy = profile.reportingCurrency;
  const m = (x: number | null) => moneyMillions(x, ccy);
  const p = (x: number | null) => (x == null ? "—" : pct(x, 1, false));
  const g = (x: number | null) => (x == null ? "—" : pct(x, 1));
  const rows: [string, (f: FinancialPeriod) => string, boolean?][] = [
    ["Revenue", (f) => m(f.revenue), true],
    ["Revenue growth", (f) => g(f.revenueYoyPct)],
    ["Gross profit", (f) => m(f.grossProfit)],
    ["Gross margin", (f) => p(f.grossMarginPct)],
    ["EBITDA", (f) => m(f.ebitda), true],
    ["EBITDA margin", (f) => p(f.ebitdaMarginPct)],
    ["Cash from operations (CFO)", (f) => m(f.cfo)],
    ["Capex", (f) => m(f.capex != null ? -Math.abs(f.capex) : null)],
    ["Free cash flow (CFO − Capex)", (f) => m(f.fcf), true],
    ["FCF margin", (f) => p(f.fcf != null && f.revenue ? (f.fcf / f.revenue) * 100 : null)],
    ["Net income", (f) => m(f.netIncome)],
  ];
  return (
    <section>
      <SectionTitle>Key financials</SectionTitle>
      <Card className="overflow-hidden">
        {loading ? (
          <Skeleton className="m-6 h-48" />
        ) : periods.length === 0 ? (
          <p className="px-6 py-8 text-[15px] text-ink-3">
            No financials found. {profile.notes ?? ""}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabular w-full min-w-[560px] text-[14px]">
              <thead className="border-b border-line text-[12px] text-ink-3">
                <tr>
                  <th className="py-3 pr-3 pl-6 text-left font-medium">
                    {ccy ?? ""} · {ccy === "INR" ? "₹ crore" : "millions"}
                  </th>
                  {periods.map((f) => (
                    <th
                      key={f.label + f.periodEnd}
                      className="px-3 py-3 text-right font-medium last:pr-6"
                    >
                      {f.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, fn, strong]) => (
                  <tr key={label} className="border-b border-line/70 last:border-0">
                    <td
                      className={`py-2.5 pr-3 pl-6 ${strong ? "font-medium text-ink" : "text-ink-2"}`}
                    >
                      {label}
                    </td>
                    {periods.map((f) => (
                      <td
                        key={f.label + f.periodEnd}
                        className={`px-3 py-2.5 text-right last:pr-6 ${strong ? "font-medium" : ""}`}
                      >
                        {fn(f)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="mt-3 text-[13px] text-ink-3">
        Researched by Claude from public filings
        {profile.researchedAt &&
          ` ${formatDistanceToNow(new Date(profile.researchedAt), { addSuffix: true })}`}
        . Check figures against the source documents before relying on them.
        {profile.notes && <> Notes: {profile.notes}</>}
      </p>
    </section>
  );
}

export function Sources({ profile }: { profile: CompanyProfile }) {
  if (!profile.sources.length) return null;
  return (
    <section>
      <SectionTitle>Sources</SectionTitle>
      <ul className="grid gap-x-8 gap-y-2 text-[14px] sm:grid-cols-2">
        {profile.sources.map((s) => (
          <li key={s.url} className="truncate">
            <a
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="text-ink-2 underline decoration-line underline-offset-2 hover:text-ink"
            >
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
