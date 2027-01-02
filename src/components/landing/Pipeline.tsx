import { ArrowUpRight, ChevronDown, ChevronUp, FileText, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CompanyLogo } from "@/components/holdings/CompanyLogo";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { sectorTag, STAGES, type Portfolio, type Region, type Startup } from "./data";

type View = "writeups" | "board";
const stageOf = (s: Startup) => STAGES.find((x) => x.key === s.stage)?.key ?? "Early";

/** One region's startups, by stage then A to Z: readable write-ups, or a board. */
export function Pipeline({
  region,
  query,
  data,
  loading,
}: {
  region: Region;
  query: string;
  data: Portfolio | null;
  loading: boolean;
}) {
  const [view, setView] = useState<View>("writeups");
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => {
    const words = query.trim().toLowerCase();
    const hits = (data?.startups ?? [])
      .filter((s) => s.region === region)
      .filter(
        (s) =>
          !words ||
          [s.name, s.sector, s.line, s.thesis?.view, s.location, s.investors, s.founders]
            .join(" ")
            .toLowerCase()
            .includes(words),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
    return STAGES.flatMap((st) => hits.filter((s) => stageOf(s) === st.key));
  }, [data, region, query]);

  const at = rows.findIndex((s) => s.name === open);
  const record = at >= 0 ? rows[at]! : null;
  const groups = STAGES.map((st) => ({
    st,
    items: rows.filter((s) => stageOf(s) === st.key),
  })).filter((g) => g.items.length > 0);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-serif text-[30px] leading-tight">
          {region === "india" ? "India" : "Europe"}{" "}
          {rows.length > 0 && <span className="text-ink-3">{rows.length}</span>}
        </h2>
        <div className="flex gap-1 rounded-full border border-line p-1">
          {(
            [
              ["writeups", "Write-ups"],
              ["board", "Board"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={view === k}
              onClick={() => setView(k)}
              className={cn(
                "rounded-full px-3.5 py-1 text-[13px] font-medium",
                view === k ? "bg-ink text-paper" : "text-ink-2 hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-8 grid gap-10 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-[14px] bg-ink/[0.05]" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="py-14 text-ink-3">
          {query
            ? `Nothing in ${region === "india" ? "India" : "Europe"} matches “${query}”`
            : "Pipeline unavailable right now"}
        </p>
      ) : view === "writeups" ? (
        groups.map(({ st, items }) => (
          <section key={st.key} className="mt-8" aria-label={st.label}>
            <h3 className="label-caps border-b border-line pb-3 font-semibold">{st.label}</h3>
            <ul className="grid gap-x-10 md:grid-cols-2">
              {items.map((s) => (
                <WriteUp key={s.name} s={s} onOpen={() => setOpen(s.name)} />
              ))}
            </ul>
          </section>
        ))
      ) : (
        <div className="no-scrollbar -mx-4 mt-8 flex snap-x scroll-px-4 items-start gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0">
          {groups.map(({ st, items }) => (
            <section
              key={st.key}
              aria-label={st.label}
              className="w-[272px] shrink-0 snap-start xl:w-auto xl:min-w-0 xl:flex-1"
            >
              <h3 className="label-caps flex justify-between border-b border-line pb-3 font-semibold">
                {st.label} <span className="font-normal text-ink-3">{items.length}</span>
              </h3>
              <ul className="mt-3 space-y-3">
                {items.map((s) => (
                  <li key={s.name}>
                    <button
                      type="button"
                      onClick={() => setOpen(s.name)}
                      className="w-full rounded-[14px] border border-line p-4 text-left hover:border-ink/40"
                    >
                      <span className="flex items-center gap-2.5">
                        <CompanyLogo
                          name={s.name}
                          website={s.website}
                          size={26}
                          className="rounded-[7px]"
                        />
                        <span className="font-serif text-[20px] leading-tight">{s.name}</span>
                      </span>
                      <span className="mt-2 block text-[13px] leading-relaxed text-ink-2">
                        {s.line}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {record && (
        <Record
          key={record.name}
          s={record}
          owner={!!data?.owner}
          position={`${at + 1} of ${rows.length}`}
          onPrev={at > 0 ? () => setOpen(rows[at - 1]!.name) : undefined}
          onNext={at < rows.length - 1 ? () => setOpen(rows[at + 1]!.name) : undefined}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

function Meta({ items }: { items: (string | null | undefined)[] }) {
  const [first, ...rest] = items.filter(Boolean);
  return (
    <p className="label-caps text-[11px] text-ink-3">
      <span className="font-semibold text-ink-2">{first}</span>
      {rest.map((x) => (
        <span key={x}> · {x}</span>
      ))}
    </p>
  );
}

function Chips({ text, max }: { text: string | null; max?: number }) {
  const all = text?.split(" · ") ?? [];
  if (all.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {all.slice(0, max).map((x) => (
        <li key={x} className="rounded-full border border-ink/25 px-2.5 py-0.5 text-[12px]">
          {x}
        </li>
      ))}
    </ul>
  );
}

function WriteUp({ s, onOpen }: { s: Startup; onOpen: () => void }) {
  return (
    <li className="flex gap-4 border-b border-line py-6">
      <CompanyLogo name={s.name} website={s.website} size={40} className="mt-0.5" />
      <div className="min-w-0">
        <Meta items={[sectorTag(s.sector), s.round]} />
        <h4 className="font-serif mt-1.5 text-[24px] leading-tight">{s.name}</h4>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{s.thesis?.view ?? s.line}</p>
        <div className="mt-3">
          <Chips text={s.investors} max={3} />
        </div>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Read the write-up on ${s.name}`}
          className="mt-3 text-[13px] underline decoration-ink/40 underline-offset-4 hover:decoration-ink"
        >
          {s.thesis?.why ? "Read the write-up" : "See details"}
        </button>
      </div>
    </li>
  );
}

function Record({
  s,
  owner,
  position,
  onPrev,
  onNext,
  onClose,
}: {
  s: Startup;
  owner: boolean;
  position: string;
  onPrev: (() => void) | undefined;
  onNext: (() => void) | undefined;
  onClose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);
  const t = s.thesis;
  const parts = (
    [
      ["Why it matters", t?.why],
      ["Why now", t?.now],
      ["What has to go right", t?.right],
    ] as const
  ).filter((x) => x[1]);
  const facts = (
    [
      ["Last round", s.round],
      ["Team", s.founders],
      ["Based in", s.location],
      ["Founded", s.founded],
    ] as const
  ).filter((f) => f[1]);
  const icon =
    "grid size-9 place-items-center rounded-full border border-line text-ink-2 hover:border-ink/50 hover:text-ink disabled:opacity-30";
  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 size-full cursor-default bg-[#04100c]/70"
      />
      <section
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={`${s.name} record`}
        tabIndex={-1}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="record-in absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-paper outline-none sm:w-[560px]"
      >
        <div className="flex items-center gap-2 border-b border-line px-5 py-3 sm:px-8">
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
          <span className="tabular ml-1 text-[12px] text-ink-3">{position}</span>
          <button
            type="button"
            className={cn(icon, "ml-auto")}
            aria-label="Close record"
            onClick={onClose}
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-8 sm:px-8">
          <Meta items={[STAGES.find((x) => x.key === stageOf(s))!.label, sectorTag(s.sector)]} />
          <div className="mt-3 flex items-center gap-4">
            <CompanyLogo name={s.name} website={s.website} size={48} />
            <h3 className="font-serif text-[44px] leading-none">{s.name}</h3>
          </div>
          <p className="font-serif mt-5 text-[24px] leading-snug">{t?.view ?? s.line}</p>

          {parts.map(([k, v]) => (
            <Part key={k} title={k}>
              <p>{v}</p>
            </Part>
          ))}
          {!!t?.risks.length && (
            <Part title="Risks">
              <ul className="space-y-2">
                {t.risks.map((r) => (
                  <li key={r} className="relative pl-[18px]">
                    <span className="absolute top-[0.62em] left-0 size-1.5 rounded-full bg-ink" />
                    {r}
                  </li>
                ))}
              </ul>
            </Part>
          )}
          {owner && <OwnerMemos name={s.name} />}

          <dl className="mt-8 grid overflow-hidden rounded-[14px] border border-line sm:grid-cols-2">
            {facts.map(([k, v]) => (
              <div key={k} className="border-b border-line px-4 py-3 sm:odd:border-r">
                <dt className="label-caps text-[11px] text-ink-3">{k}</dt>
                <dd className="mt-1 text-[14px]">{v}</dd>
              </div>
            ))}
          </dl>
          {s.investors && (
            <div className="mt-6">
              <p className="label-caps mb-2.5 text-[11px] text-ink-3">Backers</p>
              <Chips text={s.investors} />
            </div>
          )}
          {s.website && (
            <a
              href={`https://${s.website}`}
              target="_blank"
              rel="noreferrer"
              className="mt-8 inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-[14px] font-semibold text-paper hover:bg-ink/90"
            >
              {s.website} <ArrowUpRight className="size-4" aria-hidden />
            </a>
          )}
        </div>
      </section>
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7 border-t border-line pt-5">
      <h4 className="font-serif text-[22px] leading-tight">{title}</h4>
      <div className="mt-2 text-[15px] leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

/** Memos and decks for the signed-in owner. Row-level security returns nothing to anyone else. */
function OwnerMemos({ name }: { name: string }) {
  const q = useQuery({
    queryKey: ["owner-memos", name],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("private_documents")
        .select("id, title, summary, external_url, private_companies!inner(name)")
        .eq("private_companies.name", name)
        .order("uploaded_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    staleTime: 300_000,
  });
  if (!q.data?.length) return null;
  return (
    <Part title="Memos and decks">
      <p className="text-[13px] text-ink-3">Only you see these</p>
      <ul className="mt-3 space-y-5">
        {q.data.map((d) => (
          <li key={d.id}>
            {d.external_url ? (
              <a
                href={d.external_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-ink underline underline-offset-4"
              >
                <FileText className="size-3.5" aria-hidden /> {d.title}
              </a>
            ) : (
              <span className="font-medium text-ink">{d.title}</span>
            )}
            {d.summary && <p className="mt-1">{d.summary}</p>}
          </li>
        ))}
      </ul>
    </Part>
  );
}
