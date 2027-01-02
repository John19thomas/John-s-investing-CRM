import { Link } from "react-router";
import { CompanyLogo } from "@/components/holdings/CompanyLogo";
import { moneyCompact, pct } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BROKER, type Book, type Portfolio, type PublicHolding, type Segment } from "./data";

const tone = (x: number | null | undefined) =>
  x == null ? "text-ink-3" : x >= 0 ? "text-gain" : "text-loss";

/** Public markets tracker: India on one side, global on the other. Percentages only. */
export function PortfolioWindow({ data, loading }: { data: Portfolio | null; loading: boolean }) {
  const a = data?.allocation;
  return (
    <div className="overflow-hidden rounded-[14px] border border-line bg-white text-[13px] shadow-[0_1px_2px_rgba(16,24,40,0.05),0_24px_60px_-20px_rgba(16,24,40,0.22)]">
      {a && (
        <div className="border-b border-line bg-[#fbfbfb] px-4 py-4 sm:px-6">
          <div className="flex justify-between font-medium">
            <span>
              India <span className="tabular text-ink-3">{pct(a.india, 0, false)}</span>
            </span>
            {data?.owner && data.totalInr != null && (
              <span className="text-ink-3">
                {moneyCompact(data.totalInr, "INR")} · only you see this
              </span>
            )}
            <span>
              Global <span className="tabular text-ink-3">{pct(a.global, 0, false)}</span>
            </span>
          </div>
          <div className="mt-2.5 flex h-2 gap-[2px] overflow-hidden rounded-full">
            <div className="bg-brand" style={{ width: `${a.india}%` }} />
            <div className="flex-1 bg-series-2" />
          </div>
        </div>
      )}
      <div className="grid divide-line max-lg:divide-y lg:grid-cols-2 lg:divide-x">
        {(["india", "global"] as const).map((book) => (
          <BookColumn
            key={book}
            book={book}
            seg={data?.segments.find((s) => s.key === book)}
            rows={(data?.holdings ?? []).filter((h) => h.segment === book)}
            updates={book === "global" ? (data?.updates ?? []) : []}
            loading={loading}
            owner={!!data?.owner}
          />
        ))}
      </div>
    </div>
  );
}

const COLS =
  "grid shrink-0 grid-cols-[52px_56px_52px] gap-2 text-right sm:grid-cols-[84px_60px_56px]";

function BookColumn({
  book,
  seg,
  rows,
  updates,
  loading,
  owner,
}: {
  book: Book;
  seg: Segment | undefined;
  rows: PublicHolding[];
  updates: Portfolio["updates"];
  loading: boolean;
  owner: boolean;
}) {
  const top = Math.max(...rows.map((h) => h.segmentWeightPct ?? 0), 1);
  return (
    <section className="min-w-0" aria-label={`${book} equities`}>
      <header className="flex items-end justify-between gap-4 px-4 pt-5 pb-5 sm:px-6">
        <div>
          <h3 className="text-[20px] font-semibold tracking-[-0.02em]">
            {book === "india" ? "India" : "Global"}
          </h3>
          <p className="mt-0.5 text-ink-3">
            {seg
              ? [`${seg.count} holdings`, ...(seg.sources ?? []).map((x) => BROKER[x] ?? x)].join(
                  " · ",
                )
              : " "}
            {owner && seg?.value != null && ` · ${moneyCompact(seg.value, seg.currency)}`}
          </p>
        </div>
        {seg && (
          <dl className="flex gap-6 text-right">
            {(
              [
                ["Today", seg.dayChangePct],
                ["Return", seg.returnPct],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12px] text-ink-3">{k}</dt>
                <dd className={cn("tabular text-[20px] font-semibold tracking-[-0.02em]", tone(v))}>
                  {pct(v, 1)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </header>
      <div className="flex items-center justify-between border-y border-line bg-[#fbfbfb] px-4 py-2 font-medium text-ink-3 sm:px-6">
        Company
        <span className={COLS}>
          <span>Weight</span>
          <span>Today</span>
          <span>Return</span>
        </span>
      </div>
      {loading ? (
        <div className="space-y-2 p-4 sm:px-6">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-9 animate-pulse rounded-[6px] bg-paper-2" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="px-6 py-10 text-center text-ink-3">Holdings unavailable right now</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((h) => (
            <li key={h.symbol}>
              <Link
                to={`/company/${encodeURIComponent(h.symbol)}`}
                className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#fafafa] sm:px-6"
              >
                <CompanyLogo
                  name={h.name}
                  website={h.website}
                  size={26}
                  className="rounded-[7px]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium">{h.name}</span>
                  {owner && h.value != null && (
                    <span className="tabular block text-[11.5px] text-ink-3">
                      {moneyCompact(h.value, h.currency)}
                    </span>
                  )}
                </span>
                <span className={COLS}>
                  <span className="flex items-center justify-end gap-2">
                    <span className="h-1 w-8 overflow-hidden rounded-full bg-paper-2 max-sm:hidden">
                      <span
                        className={cn(
                          "block h-full rounded-full",
                          book === "india" ? "bg-brand" : "bg-series-2",
                        )}
                        style={{ width: `${((h.segmentWeightPct ?? 0) / top) * 100}%` }}
                      />
                    </span>
                    <span className="tabular w-10 text-ink-2">
                      {pct(h.segmentWeightPct, 1, false)}
                    </span>
                  </span>
                  <span className={cn("tabular", tone(h.dayChangePct))}>
                    {pct(h.dayChangePct, 1)}
                  </span>
                  <span className={cn("tabular", tone(h.returnPct))}>{pct(h.returnPct, 0)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {updates.length > 0 && (
        <div className="border-t border-line px-4 pt-6 pb-6 sm:px-6">
          <h4 className="text-[14px] font-semibold">Latest results across both books</h4>
          <ul className="mt-4 space-y-5">
            {updates.map((u) => (
              <li key={u.symbol}>
                <Link to={`/company/${encodeURIComponent(u.symbol)}`} className="group flex gap-3">
                  <CompanyLogo
                    name={u.name}
                    website={u.website}
                    size={26}
                    className="mt-0.5 rounded-[7px]"
                  />
                  <span className="min-w-0">
                    <span className="font-medium group-hover:underline">{u.name}</span>
                    {u.period && <span className="text-ink-3"> · {u.period}</span>}
                    <span className="mt-0.5 block leading-relaxed text-ink-2">{u.headline}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
