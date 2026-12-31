-- Trading 212 as a holdings source, and an explicit owner for the public page and broker secrets.
alter table public.holdings drop constraint holdings_source_check;
alter table public.holdings add constraint holdings_source_check
  check (source in ('kite', 'kite_mf', 'revolut', 't212', 'manual'));
alter table public.transactions drop constraint transactions_source_check;
alter table public.transactions add constraint transactions_source_check
  check (source in ('kite', 'kite_mf', 'revolut', 't212', 'manual'));

-- Single row. RLS on with no policies: only edge functions (service role) can read it.
create table if not exists public.app_owner (
  only_row boolean primary key default true check (only_row),
  user_id uuid not null references auth.users (id) on delete cascade
);
alter table public.app_owner enable row level security;
revoke all on public.app_owner from anon, authenticated;
insert into public.app_owner (user_id)
  select user_id from public.holdings order by created_at limit 1
  on conflict do nothing;
