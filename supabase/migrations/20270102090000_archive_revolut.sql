-- The Revolut account is no longer shown. Its rows move to a private archive (service role only),
-- so they can be restored if needed.
create table if not exists public.revolut_archive (
  kind text not null check (kind in ('holding', 'transaction', 'snapshot')),
  row_data jsonb not null,
  archived_at timestamptz not null default now()
);
alter table public.revolut_archive enable row level security;
revoke all on public.revolut_archive from anon, authenticated;

insert into public.revolut_archive (kind, row_data)
select 'holding', to_jsonb(h) from public.holdings h where h.source = 'revolut'
union all
select 'transaction', to_jsonb(t) from public.transactions t where t.source = 'revolut'
union all
select 'snapshot', to_jsonb(s) from public.portfolio_snapshots s where s.source = 'revolut';

delete from public.holdings where source = 'revolut';
delete from public.transactions where source = 'revolut';
delete from public.portfolio_snapshots where source = 'revolut';
