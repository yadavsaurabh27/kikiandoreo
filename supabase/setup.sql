create table if not exists public.kv_store_5ead9355 (
  key text primary key,
  value jsonb not null
);

alter table public.kv_store_5ead9355 enable row level security;
