import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSupabaseServer } from "@/lib/supabase-server";
import { sameOrigin } from "@/lib/security";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { buildSessionCookie, createRoomSession } from "@/lib/session";

const ROOM_TTL_HOURS = 6;
const ROOMS_PER_HOUR = 10;

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const supabase = getSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const limit = await rateLimit(`rooms:create:${user.id}`, ROOMS_PER_HOUR, 3600);
  const headers = rateLimitHeaders(limit);
  if (!limit.allowed) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers });
  }

  const admin = getSupabaseAdmin();
  const { data: profile, error: profileErr } = await admin
    .from("users")
    .select("id, approved_at")
    .eq("id", user.id)
    .maybeSingle();
  if (profileErr) return NextResponse.json({ error: profileErr.message }, { status: 500, headers });
  if (!profile?.approved_at) {
    return NextResponse.json({ error: "not_approved" }, { status: 403, headers });
  }

  const roomId = crypto.randomBytes(6).toString("hex");
  const publisherToken = `pub_${crypto.randomBytes(16).toString("hex")}`;
  const subscriberToken = `sub_${crypto.randomBytes(16).toString("hex")}`;
  const broadcastSecret = crypto.randomBytes(16).toString("hex");
  const expiresAt = new Date(Date.now() + ROOM_TTL_HOURS * 3600 * 1000);

  const { error: roomErr } = await admin.from("rooms").insert({
    id: roomId,
    publisher_token: publisherToken,
    subscriber_token: subscriberToken,
    broadcast_secret: broadcastSecret,
    expires_at: expiresAt.toISOString(),
    owner_id: user.id,
    text: "",
    version: 0,
  });
  if (roomErr) return NextResponse.json({ error: roomErr.message }, { status: 500, headers });

  // Mint the publisher session immediately so the creator never sees the
  // publisher token in their URL.
  const sessionId = await createRoomSession({
    roomId,
    role: "publisher",
    userId: user.id,
    expiresAt,
  });

  const res = NextResponse.json(
    {
      roomId,
      // Publisher lands directly on the room page; cookie carries the auth.
      publisherUrl: `/room/${roomId}`,
      // Subscriber link still goes through the one-time exchange at /r/...
      subscriberUrl: `/r/${roomId}/${subscriberToken}`,
      expiresAt: expiresAt.toISOString(),
    },
    { headers }
  );
  res.cookies.set(buildSessionCookie(roomId, sessionId, expiresAt));
  return res;
}
