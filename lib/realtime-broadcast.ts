// Server-side broadcast via Supabase Realtime HTTP API.
// Bypasses any need for the server to hold a websocket subscription.

export async function broadcastToTopic(
  topic: string,
  event: string,
  payload: unknown
): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase server env vars");

  const res = await fetch(`${url}/realtime/v1/api/broadcast`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      messages: [{ topic, event, payload }],
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`broadcast_failed_${res.status}_${body.slice(0, 200)}`);
  }
}

export function roomTopic(roomId: string, broadcastSecret: string) {
  return `room:${roomId}:${broadcastSecret}`;
}
