import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export type RoomRole = "publisher" | "subscriber";

export type RoomSession = {
  sessionId: string;
  roomId: string;
  role: RoomRole;
  userId: string | null;
  expiresAt: Date;
};

export function cookieNameForRoom(roomId: string) {
  return `cr_${roomId}`;
}

export function newSessionId() {
  return crypto.randomBytes(24).toString("hex");
}

export async function createRoomSession(args: {
  roomId: string;
  role: RoomRole;
  userId: string | null;
  expiresAt: Date;
}): Promise<string> {
  const sessionId = newSessionId();
  const admin = getSupabaseAdmin();
  const { error } = await admin.from("room_sessions").insert({
    session_id: sessionId,
    room_id: args.roomId,
    role: args.role,
    user_id: args.userId,
    expires_at: args.expiresAt.toISOString(),
  });
  if (error) throw new Error(error.message);
  return sessionId;
}

export async function readRoomSession(roomId: string): Promise<RoomSession | null> {
  const sessionId = cookies().get(cookieNameForRoom(roomId))?.value;
  if (!sessionId) return null;
  const admin = getSupabaseAdmin();
  const { data } = await admin
    .from("room_sessions")
    .select("session_id, room_id, role, user_id, expires_at")
    .eq("session_id", sessionId)
    .eq("room_id", roomId)
    .maybeSingle();
  if (!data) return null;
  const expiresAt = new Date(data.expires_at);
  if (expiresAt.getTime() < Date.now()) return null;
  return {
    sessionId: data.session_id,
    roomId: data.room_id,
    role: data.role as RoomRole,
    userId: data.user_id,
    expiresAt,
  };
}

export function buildSessionCookie(roomId: string, sessionId: string, expiresAt: Date) {
  return {
    name: cookieNameForRoom(roomId),
    value: sessionId,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}
