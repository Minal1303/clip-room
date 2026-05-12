import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { broadcastToTopic, roomTopic } from "@/lib/realtime-broadcast";
import { readRoomSession } from "@/lib/session";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { sameOrigin } from "@/lib/security";

const MAX_PAYLOAD_BYTES = 50 * 1024;
const UPDATES_PER_MINUTE = 120;

export async function POST(req: Request, { params }: { params: { roomId: string } }) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { roomId } = params;

  const session = await readRoomSession(roomId);
  if (!session || session.role !== "publisher") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const limit = await rateLimit(`rooms:update:${roomId}`, UPDATES_PER_MINUTE, 60);
  const headers = rateLimitHeaders(limit);
  if (!limit.allowed) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers });
  }

  let body: { text?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400, headers });
  }
  const { text } = body;
  if (typeof text !== "string") {
    return NextResponse.json({ error: "bad_payload" }, { status: 400, headers });
  }
  if (Buffer.byteLength(text, "utf8") > MAX_PAYLOAD_BYTES) {
    return NextResponse.json({ error: "payload_too_large" }, { status: 413, headers });
  }

  const admin = getSupabaseAdmin();
  const { data: room, error: rErr } = await admin
    .from("rooms")
    .select("id, broadcast_secret, expires_at, owner_id, version, users:owner_id(approved_at)")
    .eq("id", roomId)
    .maybeSingle();
  if (rErr) return NextResponse.json({ error: rErr.message }, { status: 500, headers });
  if (!room) return NextResponse.json({ error: "room_not_found" }, { status: 404, headers });
  if (new Date(room.expires_at).getTime() < Date.now()) {
    return NextResponse.json({ error: "room_expired" }, { status: 410, headers });
  }

  // Bind session to actual owner.
  if (!session.userId || room.owner_id !== session.userId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });
  }

  // Re-verify owner is still approved.
  const ownerApproved = Array.isArray(room.users)
    ? (room.users[0] as { approved_at: string | null } | undefined)?.approved_at
    : (room.users as { approved_at: string | null } | null)?.approved_at;
  if (!ownerApproved) {
    return NextResponse.json({ error: "owner_not_approved" }, { status: 403, headers });
  }

  const nextVersion = (room.version ?? 0) + 1;
  const updatedAt = new Date().toISOString();
  const { error: upErr } = await admin
    .from("rooms")
    .update({ text, version: nextVersion, updated_at: updatedAt })
    .eq("id", roomId);
  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500, headers });

  try {
    await broadcastToTopic(
      roomTopic(roomId, room.broadcast_secret),
      "text",
      { text, version: nextVersion, updatedAt }
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "broadcast_failed" },
      { status: 502, headers }
    );
  }

  return NextResponse.json({ ok: true, version: nextVersion }, { headers });
}
