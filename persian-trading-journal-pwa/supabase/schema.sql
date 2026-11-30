-- =====================================================================
--  Trading Journal (ژورنال معاملاتی) – Supabase schema
--  Paste this WHOLE file into: Supabase Dashboard → SQL Editor → New query → Run
--  Safe to run more than once (idempotent).
-- =====================================================================

-- ---------- helper: updated_at trigger ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- profiles (1 row per user; settings stored as jsonb) ----------
create table if not exists public.profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  settings     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------- accounts (multiple trading accounts per user) ----------
create table if not exists public.accounts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  name            text not null,
  broker          text,
  type            text not null default 'live' check (type in ('live','demo','prop')),
  currency        text not null default 'USD',
  initial_balance numeric not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists accounts_user_idx on public.accounts(user_id);

-- ---------- trades ----------
create table if not exists public.trades (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  account_id       uuid not null references public.accounts(id) on delete cascade,
  import_batch_id  uuid,

  symbol           text not null,
  market           text,
  direction        text not null check (direction in ('long','short')),
  status           text not null default 'closed' check (status in ('open','closed')),
  order_type       text,
  timeframe        text,
  session          text,
  market_condition text,
  htf_bias         text,
  setup            text,
  grade            text,

  entry_time       timestamptz not null default now(),
  exit_time        timestamptz,

  entry_price      numeric,
  exit_price       numeric,
  stop_loss        numeric,
  take_profit      numeric,
  volume           numeric,
  risk_percent     numeric,
  risk_amount      numeric,
  commission       numeric not null default 0,
  swap             numeric not null default 0,
  gross_pnl        numeric,
  net_pnl          numeric,
  r_multiple       numeric,
  planned_rr       numeric,
  pips             numeric,
  mae              numeric,
  mfe              numeric,

  confidence       smallint check (confidence between 1 and 5),
  emotion_before   text,
  emotion_after    text,
  followed_plan    boolean,
  checklist        jsonb not null default '{}'::jsonb,
  mistake_tags     text[] not null default '{}',
  tags             text[] not null default '{}',

  reason           text,
  mistakes         text,
  lessons          text,
  notes            text,

  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists trades_user_entry_idx   on public.trades(user_id, entry_time desc);
create index if not exists trades_user_symbol_idx  on public.trades(user_id, symbol);
create index if not exists trades_user_account_idx on public.trades(user_id, account_id);
create index if not exists trades_user_status_idx  on public.trades(user_id, status);
create index if not exists trades_user_batch_idx   on public.trades(user_id, import_batch_id) where import_batch_id is not null;

-- ---------- trade_images ----------
create table if not exists public.trade_images (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  trade_id    uuid not null references public.trades(id) on delete cascade,
  path        text not null,
  thumb_path  text,
  size_bytes  bigint not null default 0,
  caption     text,
  kind        text not null default 'other' check (kind in ('before','after','other')),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists trade_images_user_idx  on public.trade_images(user_id);
create index if not exists trade_images_trade_idx on public.trade_images(trade_id, sort_order);

-- ---------- cash_transactions (deposits / withdrawals) ----------
create table if not exists public.cash_transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  account_id  uuid not null references public.accounts(id) on delete cascade,
  type        text not null check (type in ('deposit','withdrawal')),
  amount      numeric not null check (amount >= 0),
  note        text,
  occurred_at timestamptz not null default now(),
  created_at  timestamptz not null default now()
);
create index if not exists cash_user_idx on public.cash_transactions(user_id, occurred_at desc);

-- ---------- daily_journals ----------
create table if not exists public.daily_journals (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  day            date not null,
  pre_plan       text,
  bias           text,
  review         text,
  mood           smallint check (mood between 1 and 5),
  followed_rules boolean,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, day)
);
create index if not exists journals_user_day_idx on public.daily_journals(user_id, day desc);

-- ---------- updated_at triggers ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','accounts','trades','daily_journals'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------- Row Level Security: every user only sees their own rows ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','accounts','trades','trade_images','cash_transactions','daily_journals'] loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
    execute format('create policy %I on public.%I for select to authenticated using (auth.uid() = user_id)', t || '_select_own', t);

    execute format('drop policy if exists %I on public.%I', t || '_insert_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (auth.uid() = user_id)', t || '_insert_own', t);

    execute format('drop policy if exists %I on public.%I', t || '_update_own', t);
    execute format('create policy %I on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t || '_update_own', t);

    execute format('drop policy if exists %I on public.%I', t || '_delete_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using (auth.uid() = user_id)', t || '_delete_own', t);
  end loop;
end $$;

-- ---------- auto-create a profile for every new user ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, nullif(trim(coalesce(new.raw_user_meta_data->>'display_name', '')), ''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Back-fill profiles for users that signed up before this script was run
insert into public.profiles (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- ---------- delete my account (called from Settings; removes ALL my rows) ----------
-- Stored images are removed by the app first (via the Storage API), then this
-- function deletes the auth user; all tables cascade automatically.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------- Storage: private bucket "trade-images" ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'trade-images', 'trade-images', false, 15728640,
  array['image/webp','image/jpeg','image/png','image/gif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Objects live at  {user_id}/{trade_id}/{file}  → first folder must equal the user's id
drop policy if exists "trade_images_storage_select" on storage.objects;
create policy "trade_images_storage_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'trade-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "trade_images_storage_insert" on storage.objects;
create policy "trade_images_storage_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'trade-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "trade_images_storage_update" on storage.objects;
create policy "trade_images_storage_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'trade-images' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'trade-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "trade_images_storage_delete" on storage.objects;
create policy "trade_images_storage_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'trade-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- Done ✔
