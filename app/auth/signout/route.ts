import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase-server";
import { sameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return new NextResponse("forbidden", { status: 403 });
  }
  const supabase = getSupabaseServer();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}
