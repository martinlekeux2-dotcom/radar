alter table public.live_update
  add column if not exists timeline jsonb not null default '[]'::jsonb;
