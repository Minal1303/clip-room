import { redirect } from "next/navigation";
import Link from "next/link";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSupabaseServer } from "@/lib/supabase-server";
import { readRoomSession } from "@/lib/session";
import { RoomEditor } from "@/components/room-editor";
import { SubscriberPanel } from "@/components/subscriber-panel";
import { ShareRoomCard } from "@/components/share-room-card";
import { SiteHeader, type HeaderUser } from "@/components/site-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Hourglass } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function RoomPage({ params }: { params: { roomId: string } }) {
  const { roomId } = params;

  const session = await readRoomSession(roomId);
  if (!session) redirect("/");

  // Cookie alone is not enough — verify the visitor is still the signed-in user
  // bound to this session. Stops viewing after sign-out / account swap.
  const supabase = getSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/room/${roomId}`)}`);
  if (!session.userId || session.userId !== user.id) redirect("/");

  const admin = getSupabaseAdmin();
  const { data: room } = await admin
    .from("rooms")
    .select("id, subscriber_token, broadcast_secret, expires_at, text, owner_id")
    .eq("id", roomId)
    .maybeSingle();
  if (!room) redirect("/");

  const expiresAt = new Date(room.expires_at).getTime();
  const expired = expiresAt < Date.now();

  let headerUser: HeaderUser = null;
  const { data: profile } = await admin
    .from("users")
    .select("email, first_name, last_name, approved_at")
    .eq("id", user.id)
    .maybeSingle();

  if (session.role === "publisher") {
    if (room.owner_id !== user.id) redirect("/");
    if (!profile?.approved_at) redirect("/");
  }

  if (profile) {
    headerUser = {
      email: profile.email,
      firstName: profile.first_name,
      lastName: profile.last_name,
      approved: !!profile.approved_at,
    };
  }

  if (expired) {
    return (
      <>
        <SiteHeader user={headerUser} />
        <main className="max-w-2xl mx-auto px-6 py-24">
          <Alert variant="destructive">
            <Hourglass />
            <AlertTitle>This room has expired</AlertTitle>
            <AlertDescription>
              Rooms live for six hours. The contents are gone — open a fresh one.
            </AlertDescription>
            <div className="mt-4">
              <Button asChild variant="outline" size="sm">
                <Link href="/"><ArrowLeft /> Back to home</Link>
              </Button>
            </div>
          </Alert>
        </main>
      </>
    );
  }

  const initialText = room.text ?? "";
  // Subscriber link still embeds the subscriber token because that's the only
  // way to bootstrap a brand new viewer. Token only ever lives on /r/...
  const subscriberUrl = `/r/${roomId}/${room.subscriber_token}`;
  const ttlMinutes = Math.max(0, Math.round((expiresAt - Date.now()) / 60000));

  return (
    <>
      <SiteHeader user={headerUser} />

      <main className="max-w-5xl mx-auto px-6 py-10 lg:py-16 space-y-10 animate-fade-up">
        <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b">
          <div className="space-y-2">
            <span className="eyebrow flex items-center gap-3">
              {session.role === "publisher" ? "Publisher view" : "Subscriber view"}
              <span className="h-px w-8 bg-foreground/30" />
              <span>Live</span>
            </span>
            <h1 className="font-display text-4xl tracking-tight leading-tight">
              {session.role === "publisher" ? "Your broadcast desk" : "On the receiving end"}
            </h1>
          </div>
          <dl className="flex gap-8 font-mono text-[11px] uppercase tracking-[0.18em] shrink-0">
            <div className="space-y-1">
              <dt className="text-muted-foreground">Room</dt>
              <dd className="text-foreground">{roomId}</dd>
            </div>
            <div className="space-y-1">
              <dt className="text-muted-foreground">Expires in</dt>
              <dd className="text-foreground tabular-nums">{ttlMinutes}m</dd>
            </div>
          </dl>
        </header>

        {session.role === "publisher" ? (
          <div className="grid lg:grid-cols-[1.65fr_1fr] gap-8 items-start">
            <RoomEditor roomId={roomId} initialText={initialText} />
            <div className="space-y-6 lg:sticky lg:top-10 self-start">
              <ShareRoomCard subscriberUrl={subscriberUrl} />
              <PublisherTips />
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-[1.65fr_1fr] gap-8 items-start">
            <SubscriberPanel
              roomId={roomId}
              broadcastSecret={room.broadcast_secret}
              initialText={initialText}
            />
            <SubscriberTips />
          </div>
        )}
      </main>
    </>
  );
}

function PublisherTips() {
  return (
    <div className="space-y-3 text-sm text-muted-foreground leading-relaxed border-l-2 pl-5">
      <span className="eyebrow text-foreground">House rules</span>
      <ul className="space-y-2.5">
        <li><span className="font-mono text-foreground/80 mr-2">·</span>Stay on this tab; closing it pauses the broadcast.</li>
        <li><span className="font-mono text-foreground/80 mr-2">·</span>Edits debounce every 250ms — feel free to type fast.</li>
        <li><span className="font-mono text-foreground/80 mr-2">·</span>Only share the subscriber link below.</li>
      </ul>
    </div>
  );
}

function SubscriberTips() {
  return (
    <div className="space-y-3 text-sm text-muted-foreground leading-relaxed border-l-2 pl-5">
      <span className="eyebrow text-foreground">Heads up</span>
      <ul className="space-y-2.5">
        <li><span className="font-mono text-foreground/80 mr-2">·</span>Click <em className="not-italic font-medium text-foreground">Enable clipboard sync</em> once.</li>
        <li><span className="font-mono text-foreground/80 mr-2">·</span>Then press <span className="font-mono text-foreground/80">⌘V</span> wherever you like.</li>
        <li><span className="font-mono text-foreground/80 mr-2">·</span>Browser blocked it? Use the manual copy button — your latest text never leaves this card.</li>
      </ul>
    </div>
  );
}
