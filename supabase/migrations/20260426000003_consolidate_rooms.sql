-- Consolidate room_text into rooms.
-- Transport switches from Postgres Changes (anon-readable table) to Realtime Broadcast.
-- Broadcast topics include a per-room random secret so an attacker who guesses the
-- 48-bit room id still cannot subscribe to updates without the 128-bit secret.

-- 1. Detach old table from realtime + remove anon access.
do $$
begin
  if exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_text'
  ) then
    alter publication supabase_realtime drop table public.room_text;
  end if;
end $$;

drop policy if exists "room_text_anon_select" on public.room_text;
drop table if exists public.room_text;

-- 2. Move text into rooms. Tokens already live here; rooms is RLS deny-all.
alter table public.rooms
  add column if not exists text text not null default '',
  add column if not exists version bigint not null default 0,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists broadcast_secret text not null default encode(extensions.gen_random_bytes(16), 'hex');

-- 3. INVARIANT: rooms must NEVER be added to supabase_realtime.
--    Replication broadcasts the whole row, which would leak publisher_token,
--    subscriber_token, and broadcast_secret to any anon subscriber.
comment on table public.rooms is
  'Holds room secrets (publisher_token, subscriber_token, broadcast_secret). Do NOT add to supabase_realtime publication.';
