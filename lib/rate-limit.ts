import { getSupabaseAdmin } from "@/lib/supabase-admin";

export type RateLimitResult = {
  allowed: boolean;
  count: number;
  resetAt: Date;
  limit: number;
};

export async function rateLimit(
  key: string,
  max: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.rpc("check_rate_limit", {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error || !data || !data[0]) {
    // Fail open: never let limiter outage block the app. Caller still emits headers.
    return {
      allowed: true,
      count: 0,
      resetAt: new Date(Date.now() + windowSeconds * 1000),
      limit: max,
    };
  }
  const row = data[0] as { allowed: boolean; count: number; reset_at: string };
  return {
    allowed: row.allowed,
    count: row.count,
    resetAt: new Date(row.reset_at),
    limit: max,
  };
}

export function rateLimitHeaders(r: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(r.limit),
    "X-RateLimit-Remaining": String(Math.max(0, r.limit - r.count)),
    "X-RateLimit-Reset": Math.floor(r.resetAt.getTime() / 1000).toString(),
  };
  if (!r.allowed) {
    const retryAfter = Math.max(1, Math.ceil((r.resetAt.getTime() - Date.now()) / 1000));
    headers["Retry-After"] = String(retryAfter);
  }
  return headers;
}
