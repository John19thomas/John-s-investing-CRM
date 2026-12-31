# John Thomas · Investing Dashboard

One view of every investment: Indian equities synced from Zerodha Kite, global equities imported
from Revolut CSV statements, and a private-markets pipeline (Global and India) where Claude reads
IC memos. The site at `/` is open to read (percentages, public research and published startup profiles only); amounts, notes and documents sit behind the owner's sign-in at `/app`.

## Stack

| Layer     | What                                                                                       |
| --------- | ------------------------------------------------------------------------------------------ |
| Front end | React 19, TypeScript, Tailwind v4, Recharts, Motion, React Router, TanStack Query          |
| Back end  | Supabase: Postgres with row-level security, Storage (`private-docs`), Auth, Edge Functions |
| AI        | Claude (Anthropic API) inside edge functions: `summarize-memo`, `ask-dashboard`            |
| Hosting   | Vercel (static SPA)                                                                        |

## Edge functions (`supabase/functions/`)

| Function           | Purpose                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kite-sync`        | Exchanges the Kite `request_token`, reads equity + MF holdings (read-only), records a daily snapshot                                                          |
| `revolut-import`   | Parses a Revolut statement or holdings CSV into positions (average cost); preview or commit                                                                   |
| `t212-sync`        | Read-only Trading 212 sync (positions, trades, dividends), owner only. Secrets `T212_API_KEY`, `T212_API_SECRET`                                              |
| `summarize-memo`   | Reads a PDF from `private-docs` with Claude; fills summary, takeaways, thesis, risks, metrics                                                                 |
| `research-company` | Claude (web search + fetch) builds a company profile: description, website/logo, latest investor presentation, 3 years of financials, market cap and net debt |
| `write-memo`       | Claude writes an investment memo for a holding from the research and the actual position (entry, holding period, XIRR)                                        |
| `ask-dashboard`    | Chat over the signed-in user's own data                                                                                                                       |

Secrets (Supabase → Edge Functions → Secrets): `ANTHROPIC_API_KEY`, `KITE_API_KEY`, `KITE_API_SECRET`.

## Develop

```bash
bun install
bun run dev        # http://localhost:5173
bun run test       # parser, XIRR and holding-period tests
bun run build
```

The app defaults to the `investing-dashboard` Supabase project; override with `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`).
