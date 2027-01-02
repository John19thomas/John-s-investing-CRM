import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export type Region = "india" | "europe" | "global";
export type Book = "india" | "global";

export type Segment = {
  key: Book;
  label: string;
  currency: string;
  count: number;
  sources?: string[];
  returnPct: number | null;
  dayChangePct: number | null;
  pricesAt: string | null;
  value?: number;
};
export type PublicHolding = {
  symbol: string;
  name: string;
  website: string | null;
  sector: string | null;
  segment: Book;
  segmentWeightPct: number | null;
  dayChangePct: number | null;
  returnPct: number | null;
  value?: number;
  currency?: string;
};
export type Startup = {
  name: string;
  website: string | null;
  sector: string | null;
  region: Region;
  stage: string;
  line: string | null;
  location: string | null;
  founded: string | null;
  founders: string | null;
  round: string | null;
  investors: string | null;
  thesis: {
    view: string | null;
    why: string | null;
    now: string | null;
    right: string | null;
    risks: string[];
  } | null;
};
export type ResultUpdate = {
  symbol: string;
  name: string;
  website: string | null;
  period: string | null;
  headline: string | null;
  date: string | null;
};
export type Portfolio = {
  owner: boolean;
  allocation: { india: number; global: number } | null;
  totalInr?: number | null;
  segments: Segment[];
  holdings: PublicHolding[];
  updates: ResultUpdate[];
  startups: Startup[];
  empty?: boolean;
};

export function usePortfolio(signedIn: boolean) {
  return useQuery({
    queryKey: ["public-portfolio", signedIn],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<Portfolio>("public-portfolio", {
        method: "GET",
      });
      if (error) throw error;
      return data!;
    },
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    staleTime: 30_000,
  });
}

export const BROKER: Record<string, string> = { kite: "Zerodha Kite", t212: "Trading 212" };

/** Board columns, by last announced round. */
export const STAGES = [
  { key: "Early", label: "Seed and earlier", dot: "#8b8fa3", tint: "#f3f4f6" },
  { key: "Series A", label: "Series A", dot: "#3b82f6", tint: "#eef5ff" },
  { key: "Series B", label: "Series B", dot: "#d98a04", tint: "#fff7e6" },
  { key: "Series C", label: "Series C and later", dot: "#1f9d61", tint: "#eaf8f0" },
] as const;

/** "Healthcare AI / admin automation" -> "Healthcare AI" for compact tags. */
export const sectorTag = (s: string | null) => s?.split(/\s+\/\s+|\s+\(/)[0] ?? null;
