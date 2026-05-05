-- ClipRoom initial schema.
-- rooms holds private metadata + tokens (service-role only).
-- room_text holds the broadcastable clipboard content (anon SELECT, realtime enabled).

create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id text primary key,
  publisher_token text not null,
  subscriber_token text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.room_text (
  room_id text primary key references public.rooms(id) on delete cascade,
  text text not null default '',
  version bigint not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists rooms_expires_at_idx on public.rooms(expires_at);

alter table public.rooms enable row level security;
alter table public.room_text enable row level security;

-- rooms: no anon access. Service role bypasses RLS.
-- (No policies => deny all for anon/authenticated.)

-- room_text: allow anon SELECT so subscribers can read latest text + receive realtime updates.
drop policy if exists "room_text_anon_select" on public.room_text;
create policy "room_text_anon_select"
  on public.room_text
  for select
  to anon, authenticated
  using (true);

-- Add room_text to the supabase_realtime publication so changes broadcast.
do $$
begin
  if not exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) then
    create publication supabase_realtime;
  end if;
end $$;

alter publication supabase_realtime add table public.room_text;

-- Cleanup function: drop expired rooms. Schedule via pg_cron in a follow-up migration if needed.
create or replace function public.cleanup_expired_rooms()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.rooms where expires_at < now();
$$;
