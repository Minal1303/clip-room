import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSupabaseServer } from "@/lib/supabase-server";
import { timingSafeEqualStr } from "@/lib/security";
import { buildSessionCookie, createRoomSession } from "@/lib/session";

// One-time token-exchange endpoint. Visitor follows /r/<roomId>/<token>;
// server validates, sets an httpOnly room-scoped cookie, and 303-redirects
// to /room/<roomId>. The token never enters the URL bar of /room/<roomId>.
//
// Auth is required for ALL roles. Anonymous users are bounced to /login.
export async function GET(
  request: Request,
  { params }: { params: { roomId: string; token: string } }
) {
  const { roomId, token } = params;
  const url = new URL(request.url);
  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/?error=${reason}`, url.origin), { status: 303 });

  // Require an authenticated Google account regardless of role.
  const supabase = getSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const next = `/r/${roomId}/${token}`;
    return NextResponse.redirect(
      new URL(`/login?next=${encodeURIComponent(next)}`, url.origin),
      { status: 303 }
    );
  }

  const admin = getSupabaseAdmin();
  const { data: room } = await admin
    .from("rooms")
    .select("id, publisher_token, subscriber_token, expires_at, owner_id")
    .eq("id", roomId)
    .maybeSingle();
  if (!room) return fail("room_not_found");
  const expiresAt = new Date(room.expires_at);
  if (expiresAt.getTime() < Date.now()) return fail("room_expired");

  let role: "publisher" | "subscriber" | null = null;
  if (timingSafeEqualStr(room.publisher_token, token)) role = "publisher";
  else if (timingSafeEqualStr(room.subscriber_token, token)) role = "subscriber";
  if (!role) return fail("invalid_token");

  if (role === "publisher") {
    if (room.owner_id !== user.id) return fail("not_owner");
    const { data: profile } = await admin
      .from("users")
      .select("approved_at")
      .eq("id", user.id)
      .maybeSingle();
    if (!profile?.approved_at) return fail("not_approved");
  }
  // Subscribers: any signed-in account is allowed. (Not gated on approved_at —
  // approval is the right to *publish*, not to *view*.)

  const sessionId = await createRoomSession({
    roomId,
    role,
    userId: user.id,
    expiresAt,
  });
  const res = NextResponse.redirect(new URL(`/room/${roomId}`, url.origin), { status: 303 });
  res.cookies.set(buildSessionCookie(roomId, sessionId, expiresAt));
  return res;
}
