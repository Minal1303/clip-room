import crypto from "node:crypto";

export function timingSafeEqualStr(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) {
    // Still do a constant-time compare against a same-length dummy
    // so callers don't leak length via timing.
    crypto.timingSafeEqual(ab, ab);
    return false;
  }
  return crypto.timingSafeEqual(ab, bb);
}

// Allow only same-origin relative paths. Reject `//evil.com`, schemes, etc.
export function safeNextPath(raw: string | null | undefined, fallback = "/"): string {
  if (!raw) return fallback;
  if (typeof raw !== "string") return fallback;
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//")) return fallback;
  if (raw.startsWith("/\\")) return fallback;
  return raw;
}

// Reject cross-origin form/fetch posts to state-changing endpoints.
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const expected = new URL(request.url).origin;
  if (origin) return origin === expected;
  if (referer) return new URL(referer).origin === expected;
  // No origin/referer header: treat as same-origin only for safe methods.
  return false;
}
