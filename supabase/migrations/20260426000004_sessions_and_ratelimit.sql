-- Lock down cleanup function (security-review #8).
revoke execute on function public.cleanup_expired_rooms() from public;
grant execute on function public.cleanup_expired_rooms() to service_role;

-- Postgres-backed rate limiter. Cheap, no Redis. Single-row upsert per key.
create table if not exists public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count int not null default 0
);

alter table public.rate_limits enable row level security;
-- No policies => only service role accesses.

create or replace function public.check_rate_limit(
  p_key text,
  p_max int,
  p_window_seconds int
) returns table (allowed boolean, count int, reset_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.rate_limits;
  now_ts timestamptz := now();
begin
  insert into public.rate_limits (key, window_start, count)
    values (p_key, now_ts, 1)
  on conflict (key) do update
    set window_start = case
          when public.rate_limits.window_start + (p_window_seconds || ' seconds')::interval < now_ts
          then now_ts
          else public.rate_limits.window_start
        end,
        count = case
          when public.rate_limits.window_start + (p_window_seconds || ' seconds')::interval < now_ts
          then 1
          else public.rate_limits.count + 1
        end
  returning * into r;

  return query
  select
    (r.count <= p_max),
    r.count,
    (r.window_start + (p_window_seconds || ' seconds')::interval);
end;
$$;

revoke execute on function public.check_rate_limit(text, int, int) from public;
grant execute on function public.check_rate_limit(text, int, int) to service_role;

-- Room sessions: opaque session ids the server hands out via httpOnly cookies after a
-- one-time exchange of the publisher/subscriber URL token. Tokens never reappear in URLs.
create table if not exists public.room_sessions (
  session_id text primary key,
  room_id text not null references public.rooms(id) on delete cascade,
  role text not null check (role in ('publisher', 'subscriber')),
  user_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists room_sessions_room_id_idx on public.room_sessions(room_id);
create index if not exists room_sessions_expires_at_idx on public.room_sessions(expires_at);

alter table public.room_sessions enable row level security;
-- No policies => service role only.
