import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Columns3,
  Globe2,
  Landmark,
  Search,
  Table2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BrandMark } from "@/components/app/Wordmark";
import { CompanyLogo } from "@/components/holdings/CompanyLogo";
import { cn } from "@/lib/utils";
import { sectorTag, STAGES, type Portfolio, type Region, type Startup } from "./data";

const REGIONS: { key: Region; label: string; flag: string }[] = [
  { key: "india", label: "India", flag: "🇮🇳" },
  { key: "europe", label: "Europe", flag: "🇪🇺" },
  { key: "global", label: "Global", flag: "🌍" },
];

/** CRM-style window: sidebar, board or table of startups, and a record preview. */
export function PipelineWindow({ data, loading }: { data: Portfolio | null; loading: boolean }) {
  const [region, setRegion] = useState<Region>("india");
  const [view, setView] = useState<"board" | "table">("board");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const all = useMemo(() => data?.startups ?? [], [data]);
  const count = (r: Region) => all.filter((s) => s.region === r).length;
  const rows = useMemo(() => {
    const words = query.trim().toLowerCase();
    const inRegion = all.filter((s) => s.region === region);
    const hits = words
      ? inRegion.filter((s) =>
          [s.name, s.sector, s.line, s.location, s.investors, s.founders]
            .join(" ")
            .toLowerCase()
            .includes(words),
        )
      : inRegion;
    // By stage, then A to Z; the board and the record arrows follow the same order.
    hits.sort((a, b) => a.name.localeCompare(b.name));
    return STAGES.flatMap((st) => hits.filter((s) => stageOf(s) === st.key));
  }, [all, region, query]);

  const at = rows.findIndex((s) => s.name === open);
  const record = at >= 0 ? rows[at]! : null;
  const pick = (r: Region) => {
    setRegion(r);
    setOpen(null);
  };

  return (
    <div className="relative flex h-[680px] overflow-hidden rounded-[14px] border border-line bg-white text-[13px] shadow-[0_1px_2px_rgba(16,24,40,0.05),0_24px_60px_-20px_rgba(16,24,40,0.22)]">
      <aside className="flex w-[216px] shrink-0 flex-col border-r border-line bg-[#fbfbfb] p-3 max-lg:hidden">
        <div className="flex items-center gap-2 px-2 py-1.5 font-semibold">
          <BrandMark className="size-4 gap-[2px]" /> JT Investing
        </div>
        <NavLabel>Pipeline</NavLabel>
        {REGIONS.map((r) => (
          <NavItem
            key={r.key}
            active={region === r.key}
            onClick={() => pick(r.key)}
            icon={<span className="text-[13px] leading-none">{r.flag}</span>}
            count={count(r.key)}
          >
            {r.label}
          </NavItem>
        ))}
        <NavLabel>Public markets</NavLabel>
        {(["india", "global"] as const).map((k) => (
          <a
            key={k}
            href="#portfolio"
            className="flex items-center gap-2 rounded-[7px] px-2 py-1.5 text-ink-2 hover:bg-black/[0.04] hover:text-ink"
          >
            {k === "india" ? (
              <Landmark className="size-3.5 text-ink-3" aria-hidden />
            ) : (
              <Globe2 className="size-3.5 text-ink-3" aria-hidden />
            )}
            {k === "india" ? "India" : "Global"}
            <span className="tabular ml-auto text-[12px] text-ink-3">
              {data?.segments.find((s) => s.key === k)?.count}
            </span>
          </a>
        ))}
        <p className="mt-auto px-2 text-[11px] leading-relaxed text-ink-3">
          My own views · company facts and rounds as reported publicly
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5 sm:px-4">
          <div className="flex gap-1 rounded-[8px] bg-paper-2 p-0.5 lg:hidden">
            {REGIONS.map((r) => (
              <Toggle key={r.key} on={region === r.key} onClick={() => pick(r.key)}>
                {r.label} <span className="tabular text-ink-3">{count(r.key) || ""}</span>
              </Toggle>
            ))}
          </div>
          <h3 className="mr-1 text-[14px] font-semibold max-lg:hidden">
            {REGIONS.find((r) => r.key === region)!.label} pipeline
          </h3>
          <div className="flex gap-1 rounded-[8px] bg-paper-2 p-0.5 max-lg:ml-auto">
            <Toggle on={view === "board"} onClick={() => setView("board")} label="Board view">
              <Columns3 className="size-3.5" aria-hidden />
              <span className="max-sm:hidden">Board</span>
            </Toggle>
            <Toggle on={view === "table"} onClick={() => setView("table")} label="Table view">
              <Table2 className="size-3.5" aria-hidden />
              <span className="max-sm:hidden">Table</span>
            </Toggle>
          </div>
          <label className="flex h-8 items-center gap-2 rounded-[8px] border border-line px-2.5 text-ink-3 focus-within:border-ink-3 max-lg:w-full lg:ml-auto lg:w-[220px]">
            <Search className="size-3.5 shrink-0" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company or backer"
              aria-label="Search the pipeline"
              className="w-full bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-3 sm:text-[13px]"
            />
          </label>
        </div>

        {loading ? (
          <div className="grid flex-1 grid-cols-2 gap-3 bg-[#fcfcfc] p-4 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-[10px] bg-paper-2" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="grid flex-1 place-items-center px-6 text-center text-[14px] text-ink-3">
            {all.length === 0 ? "Pipeline unavailable right now" : `Nothing matches “${query}”`}
          </p>
        ) : view === "board" ? (
          <Board key={region} rows={rows} open={open} onOpen={setOpen} />
        ) : (
          <TableView rows={rows} open={open} onOpen={setOpen} />
        )}
      </div>

      {record && (
        <RecordPanel
          key={record.name}
          s={record}
          position={`${at + 1} of ${rows.length}`}
          onPrev={at > 0 ? () => setOpen(rows[at - 1]!.name) : undefined}
          onNext={at < rows.length - 1 ? () => setOpen(rows[at + 1]!.name) : undefined}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

const stageOf = (s: Startup) => STAGES.find((x) => x.key === s.stage)?.key ?? "Early";

function NavLabel({ children }: { children: ReactNode }) {
  return <p className="mt-5 mb-1 px-2 text-[11px] font-medium text-ink-3">{children}</p>;
}

function NavItem({
  active,
  onClick,
  icon,
  count,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  count: number;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex items-center gap-2 rounded-[7px] px-2 py-1.5 text-left",
        active ? "bg-black/[0.06] font-medium text-ink" : "text-ink-2 hover:bg-black/[0.04]",
      )}
    >
      {icon}
      {children}
      <span className="tabular ml-auto text-[12px] font-normal text-ink-3">{count || ""}</span>
    </button>
  );
}

function Toggle({
  on,
  onClick,
  label,
  children,
}: {
  on: boolean;
  onClick: () => void;
  label?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-[6px] px-2.5 font-medium",
        on
          ? "bg-white text-ink shadow-[0_1px_2px_rgba(16,24,40,0.12)]"
          : "text-ink-3 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

type ViewProps = { rows: Startup[]; open: string | null; onOpen: (name: string) => void };

function Board({ rows, open, onOpen }: ViewProps) {
  return (
    <div className="flex min-h-0 flex-1 snap-x snap-mandatory scroll-px-3 gap-3 overflow-x-auto bg-[#fcfcfc] p-3 sm:scroll-px-4 sm:p-4 xl:grid xl:grid-cols-4">
      {STAGES.map((st) => {
        const cards = rows.filter((s) => stageOf(s) === st.key);
        return (
          <section
            key={st.key}
            aria-label={st.label}
            className={cn(
              "flex min-h-0 w-[264px] shrink-0 snap-start flex-col xl:w-auto xl:min-w-0",
              cards.length === 0 && "max-xl:hidden",
            )}
          >
            <header
              className="flex items-center gap-2 rounded-[8px] px-2.5 py-1.5 font-medium"
              style={{ background: st.tint }}
            >
              <span className="size-2 rounded-full" style={{ background: st.dot }} />
              {st.label}
              <span className="tabular ml-auto text-ink-3">{cards.length}</span>
            </header>
            <ul className="no-scrollbar mt-2 min-h-0 flex-1 space-y-2 overflow-y-auto pb-2">
              {cards.map((s) => (
                <li key={s.name}>
                  <button
                    type="button"
                    onClick={() => onOpen(s.name)}
                    className={cn(
                      "w-full rounded-[10px] border bg-white p-3 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:border-ink-3/60 hover:shadow-[0_4px_12px_-4px_rgba(16,24,40,0.14)]",
                      open === s.name ? "border-brand ring-1 ring-brand" : "border-line",
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <CompanyLogo
                        name={s.name}
                        website={s.website}
                        size={24}
                        className="rounded-[6px]"
                      />
                      <span className="truncate text-[14px] font-semibold">{s.name}</span>
                    </span>
                    {s.line && (
                      <span className="mt-2 line-clamp-2 leading-snug text-ink-2">{s.line}</span>
                    )}
                    <span className="mt-2.5 flex flex-wrap gap-1.5">
                      {sectorTag(s.sector) && <Tag>{sectorTag(s.sector)}</Tag>}
                      {s.round && <Tag>{s.round.split(" · ")[0]}</Tag>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="max-w-full truncate rounded-[6px] bg-paper-2 px-1.5 py-0.5 text-[11.5px] text-ink-2">
      {children}
    </span>
  );
}

function StageTag({ s }: { s: Startup }) {
  const st = STAGES.find((x) => x.key === stageOf(s))!;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-[6px] px-1.5 py-0.5 whitespace-nowrap"
      style={{ background: st.tint }}
    >
      <span className="size-1.5 rounded-full" style={{ background: st.dot }} />
      {st.label}
    </span>
  );
}

function TableView({ rows, open, onOpen }: ViewProps) {
  const th =
    "border-r border-b border-line px-3 py-2 text-left font-medium text-ink-3 last:border-r-0";
  const td = "max-w-[240px] truncate border-r border-b border-line px-3 py-2 last:border-r-0";
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full min-w-[860px] border-separate border-spacing-0">
        <thead className="sticky top-0 z-10 bg-white">
          <tr>
            {["Company", "Stage", "Last round", "Sector", "Based in", "Backers"].map((h) => (
              <th key={h} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr
              key={s.name}
              onClick={() => onOpen(s.name)}
              className={cn(
                "cursor-pointer hover:bg-[#fafafa]",
                open === s.name && "bg-[#f3faf6] hover:bg-[#f3faf6]",
              )}
            >
              <td className={td}>
                <button type="button" className="flex items-center gap-2.5 font-medium">
                  <CompanyLogo
                    name={s.name}
                    website={s.website}
                    size={22}
                    className="rounded-[6px]"
                  />
                  {s.name}
                </button>
              </td>
              <td className={td}>
                <StageTag s={s} />
              </td>
              <td className={cn(td, "text-ink-2")}>{s.round ?? "—"}</td>
              <td className={cn(td, "text-ink-2")}>{sectorTag(s.sector) ?? "—"}</td>
              <td className={cn(td, "text-ink-2")}>{s.location ?? "—"}</td>
              <td className={cn(td, "text-ink-2")}>{s.investors ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RecordPanel({
  s,
  position,
  onPrev,
  onNext,
  onClose,
}: {
  s: Startup;
  position: string;
  onPrev: (() => void) | undefined;
  onNext: (() => void) | undefined;
  onClose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  const facts = (
    [
      ["Sector", s.sector],
      ["Last round", s.round],
      ["Backers", s.investors],
      ["Team", s.founders],
      ["Based in", s.location],
      ["Founded", s.founded],
    ] as const
  ).filter((f) => f[1]);
  const icon =
    "grid size-7 place-items-center rounded-[6px] text-ink-2 hover:bg-paper-2 disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label={`${s.name} record`}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="record-in absolute inset-y-0 right-0 z-20 flex w-full flex-col border-l border-line bg-white shadow-[-16px_0_40px_-20px_rgba(16,24,40,0.25)] outline-none sm:w-[440px]"
    >
      <div className="flex items-center gap-0.5 border-b border-line px-3 py-2">
        <button
          type="button"
          className={icon}
          aria-label="Previous"
          disabled={!onPrev}
          onClick={onPrev}
        >
          <ChevronUp className="size-4" />
        </button>
        <button
          type="button"
          className={icon}
          aria-label="Next"
          disabled={!onNext}
          onClick={onNext}
        >
          <ChevronDown className="size-4" />
        </button>
        <span className="tabular ml-1.5 text-[12px] text-ink-3">{position}</span>
        <button type="button" className={cn(icon, "ml-auto")} aria-label="Close" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <CompanyLogo name={s.name} website={s.website} size={48} />
        <h4 className="mt-4 text-[22px] leading-tight font-semibold tracking-[-0.02em]">
          {s.name}
        </h4>
        {(s.thesis?.view ?? s.line) && (
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{s.thesis?.view ?? s.line}</p>
        )}
        <div className="mt-4">
          <StageTag s={s} />
        </div>
        <dl className="mt-6 space-y-3 border-t border-line pt-5">
          {facts.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[88px_1fr] gap-3">
              <dt className="text-ink-3">{k}</dt>
              <dd className="leading-relaxed">{v}</dd>
            </div>
          ))}
        </dl>
        {s.thesis && <Thesis t={s.thesis} />}
        {s.website && (
          <a
            href={`https://${s.website}`}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-flex items-center gap-1.5 rounded-[8px] border border-line px-3 py-2 font-medium hover:bg-paper-2"
          >
            {s.website} <ArrowUpRight className="size-3.5" aria-hidden />
          </a>
        )}
      </div>
    </section>
  );
}

function Thesis({ t }: { t: NonNullable<Startup["thesis"]> }) {
  const parts = (
    [
      ["Why it matters", t.why],
      ["Why now", t.now],
      ["What has to go right", t.right],
    ] as const
  ).filter((x) => x[1]);
  if (parts.length === 0 && t.risks.length === 0) return null;
  return (
    <div className="mt-6 space-y-5 border-t border-line pt-5 text-[14px] leading-relaxed">
      {parts.map(([k, v]) => (
        <section key={k}>
          <h5 className="font-semibold">{k}</h5>
          <p className="mt-1 text-ink-2">{v}</p>
        </section>
      ))}
      {t.risks.length > 0 && (
        <section>
          <h5 className="font-semibold">Risks</h5>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-2 marker:text-ink-3">
            {t.risks.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
