import { mergeLots, mergeSnapshots } from "@/data/liveRepo";
import type { Holding, Snapshot } from "@/data/types";
import {
  nextCursor,
  parseDividends,
  parseOrders,
  parsePositions,
  parseTicker,
  reconciled,
} from "@shared/trading212";
import { yahooTicker } from "@shared/quotes";

const pos = (
  ticker: string,
  currency: string,
  isin: string,
  q: number,
  avg: number,
  cur: number,
) => ({
  instrument: { ticker, currency, isin, name: ticker },
  quantity: q,
  averagePricePaid: avg,
  currentPrice: cur,
});

describe("Trading 212", () => {
  it("reads tickers", () => {
    expect(parseTicker("AAPL_US_EQ")).toEqual({ symbol: "AAPL", exchange: "US" });
    expect(parseTicker("BRK_B_US_EQ")).toEqual({ symbol: "BRK.B", exchange: "US" });
    expect(parseTicker("VUAGl_EQ")).toEqual({ symbol: "VUAG", exchange: "LSE" });
  });

  it("maps listings to Yahoo tickers", () => {
    const y = (symbol: string, exchange: string) =>
      yahooTicker({ source: "t212", symbol, exchange });
    expect(y("BRK.B", "US")).toBe("BRK-B");
    expect(y("VUAG", "LSE")).toBe("VUAG.L");
  });

  it("converts pence and uses the current market symbol", () => {
    const rows = parsePositions(
      [pos("LLOYl_EQ", "GBX", "GB1", 100, 50, 80), pos("FB_US_EQ", "USD", "US1", 2, 300, 600)],
      new Map([["US1", "META"]]),
    );
    expect(rows[0]).toMatchObject({
      symbol: "LLOY",
      currency: "GBP",
      avg_price: 0.5,
      last_price: 0.8,
    });
    expect(rows[1]).toMatchObject({ symbol: "META", currency: "USD", avg_price: 300 });
  });

  it("keeps executed trades only", () => {
    const item = (id: number, side: string, quantity: number, type = "TRADE") => ({
      order: {
        id,
        side,
        ticker: "AAPL_US_EQ",
        instrument: { ticker: "AAPL_US_EQ", currency: "USD" },
      },
      fill: { id, quantity, price: 10, type, filledAt: "2026-01-02T10:00:00Z" },
    });
    const t = parseOrders({
      items: [
        item(1, "BUY", 5),
        item(2, "SELL", -2),
        item(3, "BUY", 9, "STOCK_SPLIT"),
        { order: { id: 4, ticker: "AAPL_US_EQ" } },
      ],
    });
    expect(t.map((x) => [x.side, x.quantity])).toEqual([
      ["buy", 5],
      ["sell", 2],
    ]);
    expect(reconciled([{ symbol: "AAPL", quantity: 3 }], t)).toBe(true);
    expect(reconciled([{ symbol: "AAPL", quantity: 5 }], t)).toBe(false);
  });

  it("reads dividends and page cursors", () => {
    const d = parseDividends({
      items: [
        {
          ticker: "LLOYl_EQ",
          tickerCurrency: "GBX",
          reference: "r",
          paidOn: "2026-01-02T00:00:00Z",
          quantity: 100,
          grossAmountPerShare: 2,
        },
      ],
    });
    expect(d[0]).toMatchObject({ symbol: "LLOY", side: "dividend", amount: 2, currency: "GBP" });
    expect(
      nextCursor({ nextPagePath: "/api/v0/equity/history/orders?limit=50&cursor=12%3A3" }),
    ).toBe("12:3");
    expect(nextCursor({ nextPagePath: null })).toBeNull();
  });
});

it("merges the same company across brokers", () => {
  const h = (source: string, quantity: number, avgPrice: number) =>
    ({
      id: source,
      source,
      symbol: "AAPL",
      currency: "USD",
      quantity,
      avgPrice,
      lastPrice: 200,
      snapshotAt: "2026",
    }) as Holding;
  const [m, ...rest] = mergeLots([h("revolut", 1, 100), h("t212", 3, 200)]);
  expect(rest).toHaveLength(0);
  expect(m).toMatchObject({ quantity: 4, avgPrice: 175 });
});

it("carries a broker's last value forward in the value chart", () => {
  const s = (date: string, source: string, current: number): Snapshot => ({
    date,
    source,
    invested: current,
    current,
    currency: "USD",
  });
  const out = mergeSnapshots(
    [s("2026-01-01", "revolut", 10), s("2026-01-02", "t212", 5)],
    "revolut",
  );
  expect(out.map((x) => x.current)).toEqual([10, 15]);
});
