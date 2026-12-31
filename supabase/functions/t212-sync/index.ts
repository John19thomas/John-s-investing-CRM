// t212-sync: READ-ONLY Trading 212 integration (Invest / Stocks ISA accounts).
// POST { cursor?: string }
//  - without cursor: refreshes positions and dividends, then reads recent order history
//  - with cursor: continues reading older order history
//  -> { positions, trades_saved, next_cursor, retry_after, warnings, synced_at }
// Only GET requests are ever sent to Trading 212: it never places, modifies or cancels orders.
// Secrets: T212_API_KEY, T212_API_SECRET (both from Trading 212 → Settings → API).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { ownerId } from "../_shared/owner.ts";
import { toUsdRates } from "../_shared/quotes.ts";
import {
  nextCursor,
  parseDividends,
  parseOrders,
  parsePositions,
  reconciled,
  type T212Trade,
} from "../_shared/trading212.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const BASE = "https://live.trading212.com/api/v0";
const PAGES_PER_CALL = 5; // Trading 212 allows 6 history requests a minute

class T212Error extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfter = 60,
  ) {
    super(message);
  }
}

async function t212Get(path: string): Promise<unknown> {
  const key = Deno.env.get("T212_API_KEY")!.trim();
  const secret = Deno.env.get("T212_API_SECRET")?.trim();
  const r = await fetch(`${BASE}${path}`, {
    method: "GET",
    // Older keys have no secret and are sent as they are.
    headers: { Authorization: secret ? `Basic ${btoa(`${key}:${secret}`)}` : key },
  });
  if (r.ok) return r.json();
  const reset = Number(r.headers.get("x-ratelimit-reset"));
  const wait = reset > 0 ? Math.ceil(reset - Date.now() / 1000) : 60;
  const why: Record<number, string> = {
    401: "Trading 212 rejected the API key. Check T212_API_KEY and T212_API_SECRET.",
    403: `The Trading 212 key is missing a read permission for ${path.split("?")[0]}.`,
    429: "Trading 212's request limit was reached. Try again in a minute.",
  };
  throw new T212Error(
    r.status,
    why[r.status] ?? `Trading 212 returned an error (${r.status}).`,
    Math.min(90, Math.max(5, wait)),
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  // Two callers: the signed-in owner, or the database scheduler with the server-only secret.
  // The API key belongs to the owner, so nobody else may read through it.
  const url = Deno.env.get("SUPABASE_URL")!;
  const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const userId = await ownerId(db);
  if (!userId) return json({ error: "No owner set" }, 500);
  const cronSecret = req.headers.get("x-cron-secret");
  if (cronSecret) {
    const { data: cfg } = await db
      .from("app_config")
      .select("value")
      .eq("key", "cron_secret")
      .maybeSingle();
    if (!cfg?.value || cfg.value !== cronSecret) return json({ error: "Not allowed" }, 401);
  } else {
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data } = await caller.auth.getUser();
    if (!data.user) return json({ error: "Not signed in" }, 401);
    if (data.user.id !== userId) return json({ error: "Not allowed" }, 403);
  }

  if (!Deno.env.get("T212_API_KEY"))
    return json(
      {
        error: "Trading 212 isn't connected yet",
        detail: "Add T212_API_KEY and T212_API_SECRET in Supabase → Edge Functions → Secrets",
      },
      503,
    );

  let body: { cursor?: string } = {};
  try {
    body = await req.json();
  } catch {
    /* empty body */
  }

  const now = new Date().toISOString();
  const warnings: string[] = [];
  const save = async (rows: T212Trade[]) => {
    if (!rows.length) return;
    const { error } = await db.from("transactions").upsert(
      rows.map((t) => ({ ...t, user_id: userId, source: "t212" })),
      { onConflict: "user_id,source,external_id" },
    );
    if (error) throw new Error(`Saving trades failed: ${error.message}`);
  };

  try {
    const known = await db
      .from("holdings")
      .select("symbol, isin")
      .eq("user_id", userId)
      .eq("source", "t212");
    if (known.error) throw new Error(known.error.message);
    const symbols = new Map<string, string>();
    for (const h of known.data) if (h.isin) symbols.set(h.isin, h.symbol);

    // 1) Positions (first call only)
    if (!body.cursor) {
      const raw = await t212Get("/equity/positions");
      const fresh = parsePositions(raw).filter((p) => p.isin && !symbols.has(p.isin));
      if (fresh.length) {
        // Current market symbols for instruments we haven't seen before.
        try {
          const want = new Set(fresh.map((p) => p.isin));
          const wantTicker = new Set(fresh.map((p) => p.ticker));
          const list = (await t212Get("/equity/metadata/instruments")) as {
            ticker?: string;
            isin?: string;
            shortName?: string;
          }[];
          for (const i of list)
            if (i.isin && i.shortName && want.has(i.isin) && wantTicker.has(i.ticker ?? ""))
              symbols.set(i.isin, i.shortName.toUpperCase().replace(/[/_ ]/g, "."));
        } catch {
          warnings.push("Couldn't look up market symbols, so Trading 212's own were used.");
        }
      }
      const positions = parsePositions(raw, symbols);
      for (const p of positions) if (p.isin) symbols.set(p.isin, p.symbol);

      const rows = positions.map(({ ticker: _t, ...p }) => ({
        ...p,
        user_id: userId,
        source: "t212",
        pnl: p.last_price != null ? (p.last_price - p.avg_price) * p.quantity : null,
        snapshot_at: now,
        price_at: null, // lets the next quote refresh run straight away
        price_source: "trading212",
      }));
      if (rows.length) {
        const up = await db
          .from("holdings")
          .upsert(rows, { onConflict: "user_id,source,symbol,exchange" });
        if (up.error) throw new Error(`Saving holdings failed: ${up.error.message}`);
      }
      // Positions that weren't in this snapshot have been sold.
      const gone = await db
        .from("holdings")
        .delete()
        .eq("user_id", userId)
        .eq("source", "t212")
        .lt("snapshot_at", now);
      if (gone.error) throw new Error(`Clearing sold holdings failed: ${gone.error.message}`);

      // One point per day for the value chart, in USD.
      const fx = await toUsdRates(positions.map((p) => p.currency));
      if (positions.length && positions.every((p) => fx.has(p.currency))) {
        const usd = (f: (p: (typeof positions)[number]) => number) =>
          positions.reduce((a, p) => a + p.quantity * f(p) * fx.get(p.currency)!, 0);
        const snap = await db.from("portfolio_snapshots").upsert(
          {
            user_id: userId,
            snapshot_date: now.slice(0, 10),
            source: "t212",
            invested_value: usd((p) => p.avg_price),
            current_value: usd((p) => p.last_price ?? p.avg_price),
            currency: "USD",
          },
          { onConflict: "user_id,snapshot_date,source" },
        );
        if (snap.error) warnings.push("Couldn't record today's portfolio value.");
      }

      // Dividends: newest first; stop at the first page we already have.
      try {
        const seen = await db
          .from("transactions")
          .select("external_id")
          .eq("user_id", userId)
          .eq("source", "t212")
          .eq("side", "dividend");
        const ids = new Set((seen.data ?? []).map((t) => t.external_id));
        const divs: T212Trade[] = [];
        let cursor: string | null = null;
        for (let i = 0; i < PAGES_PER_CALL; i++) {
          const pageRaw = await t212Get(
            `/equity/history/dividends?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
          );
          const page = parseDividends(pageRaw, symbols);
          divs.push(...page);
          cursor = nextCursor(pageRaw);
          if (!cursor || page.every((d) => ids.has(d.external_id))) break;
        }
        await save([...new Map(divs.map((d) => [d.external_id, d])).values()]);
      } catch (e) {
        warnings.push(`Dividends weren't updated: ${(e as Error).message}`);
      }
    }

    // 2) Order history, newest first, until every open position is explained
    const held = await db
      .from("holdings")
      .select("symbol, quantity")
      .eq("user_id", userId)
      .eq("source", "t212");
    if (held.error) throw new Error(held.error.message);
    const positions = held.data.map((h) => ({ symbol: h.symbol, quantity: Number(h.quantity) }));
    const ledger = new Map<string, { symbol: string; side: string; quantity: number }>();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db
        .from("transactions")
        .select("external_id, symbol, side, quantity")
        .eq("user_id", userId)
        .eq("source", "t212")
        .in("side", ["buy", "sell"])
        .not("external_id", "like", "opening:%")
        .order("external_id")
        .range(from, from + 999);
      if (error) throw new Error(error.message);
      for (const t of data) ledger.set(t.external_id, { ...t, quantity: Number(t.quantity) });
      if (data.length < 1000) break;
    }

    let cursor: string | null = body.cursor ?? null;
    let saved = 0;
    let retryAfter = 0;
    try {
      for (let i = 0; i < PAGES_PER_CALL; i++) {
        const raw = await t212Get(
          `/equity/history/orders?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
        );
        const page = [
          ...new Map(parseOrders(raw, symbols).map((t) => [t.external_id, t])).values(),
        ];
        await save(page);
        saved += page.filter((t) => !ledger.has(t.external_id)).length;
        for (const t of page) ledger.set(t.external_id, t);
        cursor = nextCursor(raw);
        if (!cursor) break;
        if (reconciled(positions, [...ledger.values()])) {
          cursor = null;
          break;
        }
      }
      if (cursor) retryAfter = 60;
    } catch (e) {
      if (!(e instanceof T212Error)) throw e;
      if (e.status === 429 && cursor) retryAfter = e.retryAfter;
      else {
        warnings.push(`Trade history wasn't updated: ${e.message}`);
        cursor = null;
      }
    }

    return json({
      positions: positions.length,
      trades_saved: saved,
      next_cursor: cursor,
      retry_after: retryAfter,
      warnings,
      synced_at: now,
    });
  } catch (e) {
    return json({ error: (e as Error).message }, 502);
  }
});
