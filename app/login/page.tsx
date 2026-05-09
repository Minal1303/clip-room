import { redirect } from "next/navigation";
import Link from "next/link";
import { getSupabaseServer } from "@/lib/supabase-server";
import { safeNextPath } from "@/lib/security";
import { GoogleButton } from "@/components/google-button";
import { ArrowUpRight } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  const next = safeNextPath(searchParams.next, "/");
  const supabase = getSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect(next);

  return (
    <main className="min-h-screen grid lg:grid-cols-[1.05fr_1fr]">
      {/* Left — editorial hero */}
      <section className="relative flex flex-col justify-between p-10 lg:p-14 border-r border-foreground/10 overflow-hidden">
        <Link href="/" className="flex items-center gap-3 w-fit">
          <div className="relative h-7 w-7 grid place-items-center bg-foreground text-background rounded-sm">
            <span className="font-display text-base leading-none">C</span>
            <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-accent animate-pulse-soft" />
          </div>
          <span className="font-display text-lg tracking-tight">ClipRoom</span>
        </Link>

        <div className="space-y-8 max-w-xl animate-fade-up">
          <div className="eyebrow flex items-center gap-3">
            <span>Issue 01</span>
            <span className="h-px flex-1 bg-foreground/20" />
            <span>Sign in</span>
          </div>
          <h1 className="font-display text-[clamp(2.6rem,5vw,4.5rem)] leading-[0.95] tracking-tight">
            A quieter way to <em className="amber-underline not-italic">share what you just copied.</em>
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground max-w-md">
            ClipRoom is a small, considered tool. One person broadcasts. Up to ten listeners receive every keystroke straight onto their clipboard. No chat, no noise, no accounts to manage — just a paste away.
          </p>
        </div>

        <footer className="flex items-center justify-between text-xs font-mono uppercase tracking-[0.18em] text-muted-foreground">
          <span>v0.1 · paper edition</span>
          <span className="hidden sm:flex items-center gap-1">
            handcrafted with intention <ArrowUpRight className="h-3 w-3" />
          </span>
        </footer>

        <div className="pointer-events-none absolute -right-32 top-1/3 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
      </section>

      {/* Right — auth */}
      <section className="flex items-center justify-center p-8 lg:p-14">
        <div className="w-full max-w-md space-y-8 animate-fade-up">
          <div className="space-y-3">
            <span className="eyebrow">Step 01 / Authenticate</span>
            <h2 className="font-display text-3xl leading-tight tracking-tight">
              Welcome back.
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We use Google so we don&apos;t hold your password. New accounts start in <em className="not-italic font-medium">pending</em> until an admin approves them.
            </p>
          </div>

          <div className="space-y-3">
            <GoogleButton next={next} />
            <p className="text-[11px] text-muted-foreground font-mono uppercase tracking-[0.15em] text-center">
              No password · no magic links · no spam
            </p>
          </div>

          <div className="hairline" />

          <ul className="space-y-2.5 text-sm text-muted-foreground">
            <li className="flex gap-3"><span className="font-mono text-foreground/60">01</span> Sign in with Google</li>
            <li className="flex gap-3"><span className="font-mono text-foreground/60">02</span> Wait for an approval (one-time)</li>
            <li className="flex gap-3"><span className="font-mono text-foreground/60">03</span> Open a room and share the link</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
