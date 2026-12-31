// Trading 212 public API (v0) payloads -> holdings and trades. Pure functions, read-only data.
// Prices arrive in the instrument's currency; UK pence (GBX) are converted to pounds.

type Json = Record<string, unknown>;
const obj = (x: unknown): Json => (x && typeof x === "object" ? (x as Json) : {});
const num = (x: unknown): number | null => {
  const n = typeof x === "string" && x.trim() ? Number(x) : x;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
const str = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x.trim() : null);

/** Listing suffixes we can price elsewhere. Others keep Trading 212's own price. */
const EXCHANGES: Record<string, string> = {
  l: "LSE",
  d: "XETRA",
  p: "PARIS",
  a: "AMSTERDAM",
  m: "MILAN",
  e: "MADRID",
  s: "SIX",
};

/** AAPL_US_EQ -> AAPL on US; BRK_B_US_EQ -> BRK.B on US; VUAGl_EQ -> VUAG on LSE. */
export function parseTicker(ticker: string): { symbol: string; exchange: string } {
  const base = ticker.replace(/_EQ$/, "");
  const country = base.match(/^(.+)_([A-Z]{2})$/);
  if (country) return { symbol: country[1]!.replace(/_/g, "."), exchange: country[2]! };
  const m = base.match(/^(.+?)([a-z])$/);
  if (m) {
    return {
      symbol: m[1]!.replace(/_/g, ".").toUpperCase(),
      exchange: EXCHANGES[m[2]!] ?? `T212-${m[2]!}`,
    };
  }
  return { symbol: base.replace(/_/g, ".").toUpperCase(), exchange: "T212" };
}

/** Pence-quoted instruments -> pounds. */
export function normaliseCurrency(ccy: string | null): { currency: string; factor: number } {
  if (ccy === "GBX" || ccy === "GBp") return { currency: "GBP", factor: 0.01 };
  return { currency: (ccy ?? "USD").toUpperCase(), factor: 1 };
}

export type T212Position = {
  ticker: string;
  symbol: string;
  exchange: string;
  isin: string | null;
  name: string | null;
  quantity: number;
  avg_price: number;
  last_price: number | null;
  currency: string;
};

/**
 * Open positions. `symbolByIsin` holds current market symbols, because Trading 212's own tickers
 * can be out of date (e.g. FB_US_EQ for Meta).
 */
export function parsePositions(
  raw: unknown,
  symbolByIsin: Map<string, string> = new Map(),
): T212Position[] {
  if (!Array.isArray(raw)) throw new Error("Unexpected reply from Trading 212 (positions)");
  const out = new Map<string, T212Position>();
  for (const item of raw) {
    const p = obj(item);
    const ins = obj(p["instrument"]);
    const ticker = str(ins["ticker"]) ?? str(p["ticker"]);
    const quantity = num(p["quantity"]);
    const avg = num(p["averagePricePaid"]) ?? num(p["averagePrice"]);
    if (!ticker || !quantity || avg == null) continue;
    const { currency, factor } = normaliseCurrency(str(ins["currency"]));
    const isin = str(ins["isin"]);
    const t = parseTicker(ticker);
    const last = num(p["currentPrice"]);
    const row: T212Position = {
      ticker,
      symbol: (isin && symbolByIsin.get(isin)) || t.symbol,
      exchange: t.exchange,
      isin,
      name: str(ins["name"]),
      quantity,
      avg_price: avg * factor,
      last_price: last == null ? null : last * factor,
      currency,
    };
    const key = `${row.symbol}|${row.exchange}`;
    const prev = out.get(key);
    if (prev && prev.currency === row.currency) {
      const q = prev.quantity + row.quantity;
      prev.avg_price = (prev.avg_price * prev.quantity + row.avg_price * row.quantity) / q;
      prev.quantity = q;
    } else out.set(key, row);
  }
  return [...out.values()];
}

export type T212Trade = {
  external_id: string;
  symbol: string;
  trade_date: string;
  side: "buy" | "sell" | "dividend";
  quantity: number;
  price: number;
  amount: number | null;
  currency: string;
};

/** Executed fills from GET /equity/history/orders. Unfilled orders and non-trade events are skipped. */
export function parseOrders(
  raw: unknown,
  symbolByIsin: Map<string, string> = new Map(),
): T212Trade[] {
  const items = obj(raw)["items"];
  if (!Array.isArray(items)) throw new Error("Unexpected reply from Trading 212 (order history)");
  const out: T212Trade[] = [];
  for (const it of items) {
    const order = obj(obj(it)["order"]);
    const fill = obj(obj(it)["fill"]);
    const ins = obj(order["instrument"]);
    const ticker = str(ins["ticker"]) ?? str(order["ticker"]);
    const qty = num(fill["quantity"]);
    const price = num(fill["price"]);
    const at = str(fill["filledAt"]);
    const id = fill["id"] ?? order["id"];
    const type = str(fill["type"]);
    if (!ticker || !qty || price == null || !at || id == null) continue;
    if (type && type !== "TRADE") continue;
    const { currency, factor } = normaliseCurrency(str(ins["currency"]) ?? str(order["currency"]));
    const isin = str(ins["isin"]);
    const side = str(order["side"])?.toUpperCase();
    out.push({
      external_id: `t212:${id}`,
      symbol: (isin && symbolByIsin.get(isin)) || parseTicker(ticker).symbol,
      trade_date: at.slice(0, 10),
      side: side === "SELL" || (!side && qty < 0) ? "sell" : "buy",
      quantity: Math.abs(qty),
      price: price * factor,
      amount: Math.abs(qty) * price * factor,
      currency,
    });
  }
  return out;
}

/** Dividends, gross, in the instrument's currency. */
export function parseDividends(
  raw: unknown,
  symbolByIsin: Map<string, string> = new Map(),
): T212Trade[] {
  const items = obj(raw)["items"];
  if (!Array.isArray(items)) throw new Error("Unexpected reply from Trading 212 (dividends)");
  const out: T212Trade[] = [];
  for (const it of items) {
    const d = obj(it);
    const ins = obj(d["instrument"]);
    const ticker = str(d["ticker"]) ?? str(ins["ticker"]);
    const ref = str(d["reference"]);
    const paid = str(d["paidOn"]);
    const qty = num(d["quantity"]);
    const per = num(d["grossAmountPerShare"]);
    const ccy = str(d["tickerCurrency"]) ?? str(ins["currency"]);
    if (!ticker || !ref || !paid || !qty || per == null || !ccy) continue;
    const { currency, factor } = normaliseCurrency(ccy);
    const isin = str(ins["isin"]);
    out.push({
      external_id: `t212:div:${ref}`,
      symbol: (isin && symbolByIsin.get(isin)) || parseTicker(ticker).symbol,
      trade_date: paid.slice(0, 10),
      side: "dividend",
      quantity: qty,
      price: 0,
      amount: qty * per * factor,
      currency,
    });
  }
  return out;
}

/** The cursor of the next page, or null on the last page. */
export function nextCursor(raw: unknown): string | null {
  const m = str(obj(raw)["nextPagePath"])?.match(/(?:^|[?&])cursor=([^&]+)/);
  return m ? decodeURIComponent(m[1]!) : null;
}

/** True when the trades explain every open position, so older history isn't needed. */
export function reconciled(
  positions: { symbol: string; quantity: number }[],
  trades: { symbol: string; side: string; quantity: number }[],
): boolean {
  const net = new Map<string, number>();
  for (const t of trades) {
    const sign = t.side === "buy" ? 1 : t.side === "sell" ? -1 : 0;
    net.set(t.symbol, (net.get(t.symbol) ?? 0) + sign * t.quantity);
  }
  return positions.every(
    (p) => Math.abs((net.get(p.symbol) ?? 0) - p.quantity) <= Math.max(1e-6, p.quantity * 0.005),
  );
}
