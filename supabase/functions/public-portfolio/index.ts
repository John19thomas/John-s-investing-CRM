// public-portfolio: the data behind the public landing page.
// GET or POST, no sign-in needed. Visitors get percentages only (weights, day moves, returns),
// and company names and logos. With ?symbol=XYZ it returns one held
// listed company: the same percentages plus its published research and financials. When the caller is signed in as
// the owner, amounts are included too. A private company is listed only when it has a public_profile,
// and only that text is returned: never the private thesis, notes, metrics, valuation or documents.
// Prices older than 5 minutes are refreshed first (Yahoo / Finnhub, see _shared/quotes.ts).
// Secrets: FINNHUB_API_KEY (optional).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { ownerId } from "../_shared/owner.ts";
import {
  pool,
  priceUpdate,
  quoteFor,
  toUsdRates,
  usdInr,
  type QuoteRow,
} from "../_shared/quotes.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const STALE_MS = 5 * 60_000;

type Row = QuoteRow & {
  user_id: string;
  name: string | null;
  currency: string;
  last_price: number | null;
  close_price: number | null;
  day_change_pct: number | null;
  price_at: string | null;
};

const num = (x: unknown) => (x == null ? null : Number(x));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const owner = await ownerId(admin);
  if (!owner) return json({ empty: true });

  // Is the caller the owner? Then amounts are included.
  let isOwner = false;
  const auth = req.headers.get("Authorization");
  if (auth) {
    const userDb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: auth } },
    });
    const { data } = await userDb.auth.getUser();
    isOwner = data.user?.id === owner;
  }

  const load = async () => {
    const { data, error } = await admin
      .from("holdings")
      .select(
        "id, user_id, source, symbol, exchange, name, currency, quantity, avg_price, last_price, close_price, day_change_pct, price_at",
      )
      .eq("user_id", owner)
      .in("source", ["kite", "revolut", "t212"]);
    if (error) throw new Error(error.message);
    return (data ?? []) as Row[];
  };

  let rows: Row[];
  try {
    rows = await load();
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }

  // Refresh stale prices (bounded so the page stays fast).
  const now = Date.now();
  const stale = rows.filter((r) => !r.price_at || now - new Date(r.price_at).getTime() > STALE_MS);
  const [fx, usdRates] = await Promise.all([
    usdInr(),
    toUsdRates(rows.map((r) => r.currency).filter((c) => c !== "INR")),
    stale.length
      ? Promise.race([
          pool(stale, 8, async (r) => {
            const q = await quoteFor(r, Deno.env.get("FINNHUB_API_KEY") ?? null);
            if (q) {
              const u = priceUpdate(r, q);
              Object.assign(r, u);
              await admin.from("holdings").update(u).eq("id", r.id);
            }
          }),
          new Promise((res) => setTimeout(res, 8000)),
        ])
      : Promise.resolve(),
  ]);

  const { data: profiles } = await admin
    .from("company_profiles")
    .select("symbol, name, website, one_liner, sector, cheatsheet, researched_at")
    .eq("user_id", owner);
  const prof = new Map((profiles ?? []).map((p) => [p.symbol, p]));

  // One company, for the public company page.
  const wanted = new URL(req.url).searchParams.get("symbol");
  if (wanted && !rows.some((r) => r.symbol === wanted)) return json({ error: "Not found" }, 404);

  // The same company held at two brokers is one line.
  const lots = new Map<string, Row & { sources: string[] }>();
  for (const r of rows) {
    const seg = r.source === "kite" ? "india" : "global";
    const key = `${seg}:${r.symbol}:${r.currency}`;
    const prev = lots.get(key);
    if (!prev) {
      lots.set(key, { ...r, sources: [r.source] });
      continue;
    }
    const q = Number(prev.quantity) + Number(r.quantity);
    const cost =
      Number(prev.quantity) * Number(prev.avg_price ?? 0) +
      Number(r.quantity) * Number(r.avg_price ?? 0);
    lots.set(key, {
      ...prev,
      quantity: q,
      avg_price: q ? cost / q : 0,
      last_price: prev.last_price ?? r.last_price,
      close_price: prev.close_price ?? r.close_price,
      day_change_pct: prev.day_change_pct ?? r.day_change_pct,
      sources: [...prev.sources, r.source],
    });
  }

  // India in INR, global in USD; INR equivalents for combining the two.
  const toBook = (r: Row, v: number) =>
    r.source === "kite" ? v : v * (usdRates.get(r.currency) ?? (r.currency === "USD" ? 1 : NaN));
  const toInr = (r: Row, v: number) =>
    r.source === "kite" ? v : fx && Number.isFinite(v) ? v * fx : null;
  const priceable = [...lots.values()].filter((r) => Number.isFinite(toBook(r, 1)));
  const items = priceable.map((r) => {
    const qty = Number(r.quantity);
    const cost = toBook(r, qty * Number(r.avg_price ?? 0));
    const last = num(r.last_price);
    const value = last != null ? toBook(r, qty * last) : cost;
    const prevClose = num(r.close_price);
    const prevValue = prevClose ? toBook(r, qty * prevClose) : null;
    return {
      r,
      segment: r.source === "kite" ? "india" : "global",
      cost,
      value,
      prevValue,
      valueInr: toInr(r, value),
    };
  });

  const segment = (key: "india" | "global") => {
    const xs = items.filter((x) => x.segment === key);
    const value = xs.reduce((a, x) => a + x.value, 0);
    const cost = xs.reduce((a, x) => a + x.cost, 0);
    const withPrev = xs.filter((x) => x.prevValue);
    const prev = withPrev.reduce((a, x) => a + x.prevValue!, 0);
    const cur = withPrev.reduce((a, x) => a + x.value, 0);
    const latest = xs
      .map((x) => x.r.price_at)
      .filter(Boolean)
      .sort()
      .at(-1);
    return {
      key,
      label: key === "india" ? "India equities" : "Global equities",
      currency: key === "india" ? "INR" : "USD",
      count: xs.length,
      sources: [...new Set(xs.flatMap((x) => x.r.sources))],
      returnPct: cost ? (value / cost - 1) * 100 : null,
      dayChangePct: prev ? (cur / prev - 1) * 100 : null,
      pricesAt: latest ?? null,
      ...(isOwner ? { value, cost, dayChange: prev ? cur - prev : null } : {}),
    };
  };

  const segIndia = segment("india");
  const segGlobal = segment("global");
  const totalInr = items.reduce((a, x) => a + (x.valueInr ?? 0), 0);
  const indiaInr = items
    .filter((x) => x.segment === "india")
    .reduce((a, x) => a + (x.valueInr ?? 0), 0);

  const segTotals = { india: 0, global: 0 } as Record<string, number>;
  for (const x of items) segTotals[x.segment] += x.value;

  const holdings = items
    .map((x) => {
      const p = prof.get(x.r.symbol);
      return {
        symbol: x.r.symbol,
        name: p?.name ?? x.r.name ?? x.r.symbol,
        website: p?.website ?? null,
        oneLiner: p?.one_liner ?? null,
        sector: p?.sector ?? null,
        segment: x.segment,
        weightPct: fx && totalInr && x.valueInr != null ? (x.valueInr / totalInr) * 100 : null,
        segmentWeightPct: segTotals[x.segment] ? (x.value / segTotals[x.segment]!) * 100 : null,
        dayChangePct: num(x.r.day_change_pct),
        returnPct: x.cost ? (x.value / x.cost - 1) * 100 : null,
        ...(isOwner ? { value: x.value, currency: x.segment === "india" ? "INR" : "USD" } : {}),
      };
    })
    .sort((a, b) => (b.segmentWeightPct ?? 0) - (a.segmentWeightPct ?? 0));

  if (wanted) {
    // Only published, public-company research. Memos and working notes are left out.
    const [profile, financials] = await Promise.all([
      admin
        .from("company_profiles")
        .select(
          "symbol, name, website, one_liner, description, sector, country, is_fund, reporting_currency, investor_presentation_title, investor_presentation_url, investor_presentation_date, ir_url, market_cap_millions, net_debt_millions, shares_outstanding_millions, valuation_as_of, sources, cheatsheet, arr_millions, arr_label, arr_as_of, next_earnings_date, research_status, researched_at",
        )
        .eq("user_id", owner)
        .eq("symbol", wanted)
        .maybeSingle(),
      admin
        .from("financials")
        .select(
          "period_label, period_end, period_type, currency, revenue, revenue_yoy_pct, gross_profit, gross_margin_pct, ebitda, ebitda_margin_pct, cfo, capex, free_cash_flow, net_income, source_url",
        )
        .eq("user_id", owner)
        .eq("symbol", wanted)
        .order("period_end"),
    ]);
    const row = priceable.find((r) => r.symbol === wanted);
    return json({
      holding: holdings.find((h) => h.symbol === wanted) ?? null,
      price: row ? { last: num(row.last_price), currency: row.currency, at: row.price_at } : null,
      exchange: row?.exchange ?? null,
      profile: profile.data,
      financials: financials.data ?? [],
    });
  }

  const updates = (profiles ?? [])
    .filter((p) => p.cheatsheet && typeof p.cheatsheet === "object")
    .map((p) => {
      const c = p.cheatsheet as { period?: string; headline?: string; results_date?: string };
      return {
        symbol: p.symbol,
        name: p.name ?? p.symbol,
        website: p.website,
        period: c.period ?? null,
        headline: c.headline ?? null,
        date: c.results_date ?? p.researched_at?.slice(0, 10) ?? null,
      };
    })
    .filter((u) => u.headline && rows.some((r) => r.symbol === u.symbol))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 6);

  const { data: priv } = await admin
    .from("private_companies")
    .select("name, website, sector, public_profile")
    .eq("user_id", owner)
    .not("public_profile", "is", null);

  // Curated public text only. The stage is the last announced round, not our internal stage, and
  // whether a company is tracked or invested in is never returned.
  const text = (x: unknown) => (typeof x === "string" && x.trim() ? x : null);
  const thesis = (x: unknown) => {
    if (!x || typeof x !== "object") return null;
    const t = x as Record<string, unknown>;
    return {
      view: text(t.view),
      why: text(t.why),
      now: text(t.now),
      right: text(t.right),
      risks: Array.isArray(t.risks) ? t.risks.filter((r) => typeof r === "string") : [],
    };
  };
  const startups = (priv ?? [])
    .map((c) => ({ c, p: c.public_profile as Record<string, unknown> }))
    .filter(({ p }) => ["india", "europe", "global"].includes(String(p.region)))
    .sort((a, b) => Number(a.p.order ?? 99) - Number(b.p.order ?? 99))
    .map(({ c, p }) => ({
      name: c.name,
      website:
        (text(p.website) ?? text(c.website))
          ?.replace(/^https?:\/\/(www\.)?/, "")
          .replace(/\/$/, "") ?? null,
      sector: c.sector,
      region: p.region,
      stage: text(p.stage) ?? "Early",
      line: text(p.line),
      location: text(p.location),
      founded: text(p.founded),
      founders: text(p.founders),
      round: text(p.round),
      investors: text(p.investors),
      thesis: thesis(p.thesis),
    }));

  return json({
    asOf: new Date().toISOString(),
    owner: isOwner,
    fxUsdInr: fx,
    allocation:
      fx && totalInr
        ? { india: (indiaInr / totalInr) * 100, global: 100 - (indiaInr / totalInr) * 100 }
        : null,
    ...(isOwner ? { totalInr: fx ? totalInr : null } : {}),
    segments: [segIndia, segGlobal],
    holdings,
    updates,
    startups,
  });
});
