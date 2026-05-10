import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { LogOut } from "lucide-react";

export type HeaderUser = {
  email: string;
  firstName: string | null;
  lastName: string | null;
  approved: boolean;
} | null;

function initials(u: NonNullable<HeaderUser>) {
  const a = (u.firstName?.[0] ?? "").toUpperCase();
  const b = (u.lastName?.[0] ?? "").toUpperCase();
  if (a || b) return (a + b).slice(0, 2);
  return u.email.slice(0, 2).toUpperCase();
}

export function SiteHeader({ user }: { user: HeaderUser }) {
  return (
    <header className="border-b">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-3">
          <div className="relative h-7 w-7 grid place-items-center bg-primary text-primary-foreground rounded-sm">
            <span className="font-display text-base leading-none">C</span>
            <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-amber animate-pulse-soft" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-display text-lg tracking-tight">ClipRoom</span>
            <span className="eyebrow text-[10px] mt-0.5">a calmer clipboard</span>
          </div>
        </Link>

        <nav className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden sm:flex items-center gap-3 pr-2">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-primary text-primary-foreground font-mono text-xs">
                    {initials(user)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col leading-tight">
                  <span className="text-sm font-medium">
                    {user.firstName || user.email.split("@")[0]}
                  </span>
                  <Badge
                    variant={user.approved ? "secondary" : "outline"}
                    className="font-mono text-[9px] uppercase tracking-[0.18em] mt-0.5 px-1.5 py-0 h-4 w-fit"
                  >
                    {user.approved ? "approved" : "pending"}
                  </Badge>
                </div>
              </div>
              <Separator orientation="vertical" className="h-6 hidden sm:block" />
              <form action="/auth/signout" method="post">
                <Button type="submit" variant="ghost" size="sm">
                  <LogOut /> Sign out
                </Button>
              </form>
            </>
          ) : (
            <Button asChild variant="outline" size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
