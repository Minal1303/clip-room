import { redirect } from "next/navigation";
import { getSupabaseServer } from "@/lib/supabase-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { SiteHeader, type HeaderUser } from "@/components/site-header";
import { CreateRoomButton } from "@/components/create-room-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Hourglass, Keyboard, Users, Clipboard, Lock, Wifi } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = getSupabaseServer();
  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  console.log("[/] getUser", { hasUser: !!user, userId: user?.id, err: userErr?.message });

  if (!user) redirect("/login");

  const admin = getSupabaseAdmin();
  const { data: profile } = await admin
    .from("users")
    .select("email, first_name, last_name, approved_at")
    .eq("id", user.id)
    .maybeSingle();

  const approved = !!profile?.approved_at;
  const headerUser: HeaderUser = {
    email: profile?.email ?? user.email ?? "",
    firstName: profile?.first_name ?? null,
    lastName: profile?.last_name ?? null,
    approved,
  };

  const greeting = profile?.first_name || user.email?.split("@")[0] || "friend";

  return (
    <>
      <SiteHeader user={headerUser} />

      <main className="max-w-6xl mx-auto px-6 py-16 lg:py-24">
        {/* Editorial masthead */}
        <section className="relative grid lg:grid-cols-12 gap-10 lg:gap-12 animate-fade-up">
          <div className="lg:col-span-8 space-y-8">
            <div className="eyebrow flex items-center gap-3">
              <span>Vol. 01</span>
              <span className="h-px w-12 bg-foreground/30" />
              <span>Realtime clipboard rooms</span>
            </div>
            <h1 className="font-display text-[clamp(2.6rem,6vw,5.5rem)] leading-[0.95] tracking-tight">
              Hello, <em className="not-italic amber-underline">{greeting}</em>.
              <br />
              <span className="text-foreground/70">Whatever you copy</span>
              <br />
              <span>arrives instantly.</span>
            </h1>
            <p className="text-base lg:text-lg text-muted-foreground leading-relaxed max-w-xl">
              Open a room. Share its link. Anything you type lands on every viewer&apos;s clipboard the moment it changes — paste it anywhere they like.
            </p>

            {approved ? (
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4">
                <CreateRoomButton />
                <span className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  6h ttl · max 10 listeners · no logs
                </span>
              </div>
            ) : (
              <PendingNotice email={headerUser.email} />
            )}
          </div>

          {/* Right column — metadata strip */}
          <aside className="lg:col-span-4 lg:sticky lg:top-10 self-start space-y-4">
            <div className="dotline" />
            <dl className="grid grid-cols-2 gap-y-5 gap-x-4 font-mono text-[11px] uppercase tracking-[0.14em]">
              <Stat label="Status" value={approved ? "Approved" : "Pending"} accent={approved} />
              <Stat label="Listeners / room" value="≤ 10" />
              <Stat label="Auto-copy" value="Best effort" />
              <Stat label="Storage" value="Ephemeral" />
            </dl>
            <div className="dotline" />
          </aside>
        </section>

        {/* How it works */}
        <section className="mt-24 lg:mt-36">
          <div className="flex items-baseline justify-between mb-10">
            <h2 className="font-display text-3xl tracking-tight">How a room works</h2>
            <span className="eyebrow">Three moving parts</span>
          </div>

          <div className="grid md:grid-cols-3 gap-px bg-foreground/10 border border-foreground/10 rounded-md overflow-hidden">
            <Step
              n="01"
              icon={<Clipboard className="h-5 w-5" />}
              title="Open a room"
              body="One click. You become the publisher and receive a private link to share with up to ten listeners."
            />
            <Step
              n="02"
              icon={<Keyboard className="h-5 w-5" />}
              title="Type or paste"
              body="Every keystroke is debounced and broadcast over Supabase Realtime — usually under 200ms door to door."
            />
            <Step
              n="03"
              icon={<Wifi className="h-5 w-5" />}
              title="They paste"
              body="Listeners enable clipboard once. After that, your latest text is silently waiting under Cmd+V."
            />
          </div>
        </section>

        {/* Trust strip */}
        <section className="mt-24 grid md:grid-cols-3 gap-6">
          <Trust icon={<Hourglass className="h-4 w-4" />} title="Six-hour rooms" body="Rooms self-destruct on schedule. No content sits around longer than it needs to." />
          <Trust icon={<Users className="h-4 w-4" />} title="Approved access" body="Each new account is human-approved before it can broadcast — keeps the line clean." />
          <Trust icon={<Lock className="h-4 w-4" />} title="Token-scoped links" body="Publisher and subscriber URLs use distinct one-time tokens. Lose one, the other still holds." />
        </section>

        <footer className="mt-24 pt-8 border-t border-foreground/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          <span>ClipRoom · paper edition · 2026</span>
          <span>HTTPS only · service-role secrets stay on the server</span>
        </footer>
      </main>
    </>
  );
}

function Stat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="space-y-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`text-base font-display normal-case tracking-tight ${accent ? "text-amber-dark dark:text-amber-soft" : ""}`}>
        {value}
      </dd>
    </div>
  );
}

function Step({ n, icon, title, body }: { n: string; icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="bg-card p-7 space-y-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs text-muted-foreground tracking-[0.18em]">{n}</span>
        <span className="text-foreground/70">{icon}</span>
      </div>
      <h3 className="font-display text-xl tracking-tight">{title}</h3>
      <p className="text-sm text-muted-foreground leading-relaxed">{body}</p>
    </div>
  );
}

function Trust({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-foreground/80">
        {icon}
        <span className="font-display text-base">{title}</span>
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed">{body}</p>
    </div>
  );
}

function PendingNotice({ email }: { email: string }) {
  return (
    <Card className="relative max-w-xl frame-corner overflow-visible">
      <CardHeader>
        <div className="eyebrow flex items-center gap-2">
          <Hourglass className="h-3 w-3 animate-pulse-soft" /> Awaiting approval
        </div>
        <CardTitle>Your account is queued</CardTitle>
        <CardDescription>
          We approve every new account by hand to keep the system small and quiet.
          You&apos;ll get access here as soon as someone&apos;s nodded yes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between rounded-md bg-foreground/5 px-4 py-3 font-mono text-xs">
          <span className="text-muted-foreground">signed in as</span>
          <span>{email}</span>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Curious? Tap the avatar in the top right to sign out and try a different account.
        </p>
      </CardContent>
    </Card>
  );
}
