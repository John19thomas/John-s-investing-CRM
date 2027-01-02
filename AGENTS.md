# Agent notes

- Front end: Vite + React 19 + TypeScript + Tailwind v4 in `src/`. Static SPA hosted on Vercel (`vercel.json` rewrites).
- Back end: Supabase project `investing-dashboard` (`cnvdpddhihjhrglbodud`). Edge functions live in
  `supabase/functions/`; shared pure-TS code in `supabase/functions/_shared/` is also imported by the
  front end via the `@shared/*` alias. Schema changes go in `supabase/migrations/`.
- Data access goes through the `Repo` interface (`src/data/types.ts`): `liveRepo` (Supabase) for
  `/app/*`. The open website (`/`, `/company/:symbol`) reads only the `public-portfolio` function.
- Privacy: visitors get percentages, never amounts. A private company is public only through
  `private_companies.public_profile`; its `thesis` there is the owner's published view,
  without figures from decks or IC memos. Never publish the private thesis, notes, metrics, valuation or documents,
  its internal stage, or whether it is tracked or invested in. Use only publicly announced rounds.
- Brand: shared with jts-venturedesk.vercel.app. Royal green `#0b2a1f`, white type, Instrument Serif
  headlines, Inter text, pill tabs and chips, hairline dividers, dot logo with the last word in italics.
- The public site never shows or links to a sign-in. `/login` is the owner's unlinked way in.
- Read-only by design: never add code that places or modifies broker orders.
- Before pushing: `bun run typecheck && bun run lint && bun run test && bun run build`.
- Do not rewrite published git history (no force pushes or amending pushed commits).
