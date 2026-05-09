import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase-server";
import { safeNextPath } from "@/lib/security";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const error_description = searchParams.get("error_description");
  const next = safeNextPath(searchParams.get("next"), "/");

  console.log("[auth/callback] hit", { hasCode: !!code, error_description, next });

  if (error_description) {
    return NextResponse.redirect(
      `${origin}/login?err=${encodeURIComponent(error_description)}`
    );
  }

  if (code) {
    const supabase = getSupabaseServer();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("[auth/callback] exchange_failed", error);
      return NextResponse.redirect(
        `${origin}/login?err=${encodeURIComponent(error.message)}`
      );
    }
    console.log("[auth/callback] exchange_ok", { userId: data.user?.id, email: data.user?.email });
  }

  return NextResponse.redirect(`${origin}${next}`);
}
