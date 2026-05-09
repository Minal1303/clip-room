import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = new Set([
  "/login",
  "/auth/callback",
  "/auth/signout",
]);

function needsAuth(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname)) return false;
  return (
    pathname === "/" ||
    pathname.startsWith("/r/") ||
    pathname.startsWith("/room/") ||
    pathname.startsWith("/api/rooms")
  );
}

function needsApproval(pathname: string): boolean {
  return (
    pathname.startsWith("/r/") ||
    pathname.startsWith("/room/") ||
    pathname.startsWith("/api/rooms")
  );
}

function isApiRoute(pathname: string): boolean {
  return pathname.startsWith("/api/");
}

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: { headers: req.headers } });
  const { pathname } = req.nextUrl;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY!;

  const supabase = createServerClient(url, anon, {
    cookies: {
      get(name: string) {
        return req.cookies.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        req.cookies.set({ name, value, ...options });
        res = NextResponse.next({ request: { headers: req.headers } });
        res.cookies.set({ name, value, ...options });
      },
      remove(name: string, options: CookieOptions) {
        req.cookies.set({ name, value: "", ...options });
        res = NextResponse.next({ request: { headers: req.headers } });
        res.cookies.set({ name, value: "", ...options });
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();

  if (needsAuth(pathname)) {
    if (!user) {
      if (isApiRoute(pathname)) {
        return NextResponse.json({ error: "unauthorized" }, { status: 401 });
      }
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("next", pathname + req.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }

    if (needsApproval(pathname)) {
      const admin = createClient(url, serviceRole, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: profile } = await admin
        .from("users")
        .select("approved_at")
        .eq("id", user.id)
        .maybeSingle();

      if (!profile?.approved_at) {
        if (isApiRoute(pathname)) {
          return NextResponse.json({ error: "not_approved" }, { status: 403 });
        }
        return NextResponse.redirect(new URL("/?error=not_approved", req.url));
      }
    }
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
