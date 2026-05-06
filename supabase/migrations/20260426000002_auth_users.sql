-- Mirror auth.users into public.users with first/last name + approval gate.
-- approved_at IS NULL      -> account exists but cannot create rooms.
-- approved_at IS NOT NULL  -> account approved (toggle manually or via admin tooling).

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  first_name text,
  last_name text,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists users_email_idx on public.users(email);
create index if not exists users_approved_at_idx on public.users(approved_at);

alter table public.users enable row level security;

drop policy if exists "users_self_select" on public.users;
create policy "users_self_select"
  on public.users
  for select
  to authenticated
  using (id = auth.uid());

-- Pull first/last name from Google OAuth metadata. Google sets:
--   raw_user_meta_data->>'given_name'   -> first name
--   raw_user_meta_data->>'family_name'  -> last name
--   raw_user_meta_data->>'full_name'    -> "First Last"
-- Fallback: split full_name on first space.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  given text := nullif(meta->>'given_name', '');
  family text := nullif(meta->>'family_name', '');
  full_name text := nullif(meta->>'full_name', '');
begin
  if given is null and full_name is not null then
    given := split_part(full_name, ' ', 1);
  end if;
  if family is null and full_name is not null and position(' ' in full_name) > 0 then
    family := substr(full_name, position(' ' in full_name) + 1);
  end if;

  insert into public.users (id, email, first_name, last_name)
  values (new.id, new.email, given, family)
  on conflict (id) do update
    set email = excluded.email,
        first_name = coalesce(public.users.first_name, excluded.first_name),
        last_name  = coalesce(public.users.last_name,  excluded.last_name);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

-- Same trigger on update so name backfills if Google sends them later.
drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of raw_user_meta_data, email on auth.users
  for each row execute procedure public.handle_new_auth_user();

-- Tighten rooms: track approved owner.
alter table public.rooms
  add column if not exists owner_id uuid references public.users(id) on delete set null;

create index if not exists rooms_owner_id_idx on public.rooms(owner_id);
