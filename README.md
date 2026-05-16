# ClipRoom

Realtime clipboard sync rooms. One publisher broadcasts text to up to 10 subscribers; subscribers' clipboards update automatically (after a one-click permission prompt).

## Stack

- Next.js (App Router) + Tailwind + shadcn-style UI primitives
- React Query for room creation
- Supabase Postgres + Realtime (Broadcast over HTTP API) for transport
- Supabase Presence for subscriber count

Transport detail: the publisher writes via `/api/rooms/:id/update`. The route updates the (RLS-locked) `rooms` row and pushes a `broadcast` message to topic `room:{roomId}:{broadcast_secret}` via the Realtime HTTP broadcast endpoint using the service-role key. Subscribers join the topic from the browser. The 128-bit `broadcast_secret` is only ever revealed to subscribers whose `subscriber_token` validates server-side. Tokens never appear in any anon-readable table or replication payload.

### Sessions and tokens

Tokens are never used as long-lived URL parameters by the running app:

1. Visit `/r/{roomId}/{token}` once. The server validates the token, records a `room_sessions` row, and sets an httpOnly cookie `cr_{roomId}` scoped to `/`.
2. The browser is 303-redirected to `/room/{roomId}` (clean URL). All subsequent reads/writes (page render, `/api/rooms/:id/update`) authenticate via the cookie.
3. Publishers skip the `/r` exchange — `/api/rooms` POST creates the room, mints a publisher session, and sets the cookie in the same response. Their `publisherUrl` is just `/room/{roomId}`.

### Rate limits

Postgres-backed sliding window via `public.check_rate_limit(key, max, window_seconds)`. Responses include `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` headers. 429 responses also include `Retry-After`.

| Endpoint | Key | Limit |
|---|---|---|
| `POST /api/rooms` | `rooms:create:{user_id}` | 10 / hour |
| `POST /api/rooms/:id/update` | `rooms:update:{room_id}` | 120 / minute |
- Supabase Auth (Google OAuth only) + cookie-based SSR via `@supabase/ssr`
- Approval gate via `public.users.approved_at`

## Setup

```bash
cp .env.example .env.local
# fill NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_PROJECT_REF
npm install
```

## Database migrations

Migrations live in `supabase/migrations/`.

```bash
# one-time: link to remote project
SUPABASE_PROJECT_REF=xxxx npm run supabase:link

# push migrations
npm run supabase:push

# combined (CI / deploy)
SUPABASE_PROJECT_REF=xxxx npm run supabase:deploy
```

Realtime: the migration adds `public.room_text` to the `supabase_realtime` publication. Make sure Realtime is enabled in the Supabase dashboard (Database → Replication).

## Run

```bash
npm run dev
```

## Auth

Google OAuth only. Configure in Supabase dashboard:

1. Authentication → Providers → Google → enable, paste OAuth client id/secret.
2. Add the redirect URL `https://<your-domain>/auth/callback` to both Supabase and the Google OAuth client.

Each new account is mirrored into `public.users` automatically (trigger on `auth.users`). `first_name`/`last_name` come from Google's `given_name`/`family_name`. Accounts cannot create rooms until `approved_at IS NOT NULL`.

Approve a user manually:

```sql
update public.users set approved_at = now() where email = 'someone@example.com';
```

## Notes

- Auto-copy requires HTTPS and one user-initiated click first.
- Room IDs are random; tokens scoped per role. Service role key never reaches the client.
- Rooms expire after 6 hours. Run `select cleanup_expired_rooms();` periodically (cron or pg_cron).
