"use client";
import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Clipboard, Copy, ShieldAlert, CheckCircle2 } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import {
  writeClipboardDetailed,
  clipboardPermissionState,
  type ClipboardOutcome,
} from "@/lib/clipboard";
import { cn } from "@/lib/utils";
import { ConnectionStatus } from "./connection-status";

type BroadcastPayload = { text: string; version: number; updatedAt: string };

export function SubscriberPanel({
  roomId,
  broadcastSecret,
  initialText,
}: {
  roomId: string;
  broadcastSecret: string;
  initialText: string;
}) {
  const [text, setText] = useState(initialText);
  const [connected, setConnected] = useState(false);
  const [clipboardEnabled, setClipboardEnabled] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<ClipboardOutcome | null>(null);
  const [permState, setPermState] = useState<"granted" | "denied" | "prompt" | "unknown">("unknown");
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const [updateFlash, setUpdateFlash] = useState(false);
  const presenceKeyRef = useRef(`sub_${Math.random().toString(36).slice(2, 10)}`);
  const clipboardEnabledRef = useRef(false);
  const versionRef = useRef(0);

  useEffect(() => {
    clipboardEnabledRef.current = clipboardEnabled;
  }, [clipboardEnabled]);

  useEffect(() => {
    clipboardPermissionState().then(setPermState);
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    const topic = `room:${roomId}:${broadcastSecret}`;

    const dataChannel = supabase
      .channel(topic, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "text" }, ({ payload }) => {
        const p = payload as BroadcastPayload;
        if (p.version <= versionRef.current) return;
        versionRef.current = p.version;
        setText(p.text);
        setLastUpdate(Date.now());
        setUpdateFlash(true);
        setTimeout(() => setUpdateFlash(false), 600);
        if (clipboardEnabledRef.current) {
          writeClipboardDetailed(p.text).then(setLastOutcome);
        }
      })
      .subscribe();

    const presenceChannel = supabase.channel(`presence:room:${roomId}`, {
      config: { presence: { key: presenceKeyRef.current } },
    });
    presenceChannel.subscribe((status) => {
      setConnected(status === "SUBSCRIBED");
      if (status === "SUBSCRIBED") presenceChannel.track({ role: "subscriber", at: Date.now() });
    });

    return () => {
      supabase.removeChannel(dataChannel);
      supabase.removeChannel(presenceChannel);
    };
  }, [roomId, broadcastSecret]);

  async function enableClipboardSync() {
    const outcome = await writeClipboardDetailed(text || "Clipboard sync enabled");
    setLastOutcome(outcome);
    setClipboardEnabled(outcome.ok);
    setPermState(await clipboardPermissionState());
  }

  async function manualCopy() {
    const outcome = await writeClipboardDetailed(text);
    setLastOutcome(outcome);
  }

  const lastFailed = lastOutcome && !lastOutcome.ok;

  return (
    <Card className="relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-amber/60 to-transparent" />

      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <span className="eyebrow flex items-center gap-2">
            <Clipboard className="h-3 w-3" /> Section 02 / Receive
          </span>
          <CardTitle>The reading room</CardTitle>
          <CardDescription>Whatever the publisher types lands here — and on your clipboard.</CardDescription>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <ConnectionStatus connected={connected} />
          <Badge
            variant={clipboardEnabled ? "secondary" : "outline"}
            className={cn(
              "font-mono text-[10px] uppercase tracking-[0.18em] gap-1.5",
              clipboardEnabled
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-amber-dark dark:text-amber-soft"
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                clipboardEnabled ? "bg-emerald-500 animate-pulse-soft" : "bg-amber"
              )}
            />
            {clipboardEnabled ? "Auto-copy on" : "Auto-copy off"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {!clipboardEnabled && !lastFailed && (
          <Alert>
            <ShieldAlert />
            <AlertTitle>One small permission, then we&apos;re quiet.</AlertTitle>
            <AlertDescription>
              Browsers won&apos;t let us touch your clipboard until you allow it once. Tap below — every future update writes silently afterwards.
            </AlertDescription>
            <div className="mt-4">
              <Button onClick={enableClipboardSync} className="bg-amber text-bone-50 hover:bg-amber-dark">
                <Clipboard /> Enable clipboard sync
              </Button>
            </div>
          </Alert>
        )}

        {lastFailed && (
          <Alert variant="destructive">
            <ShieldAlert />
            <AlertTitle>{titleFor(lastOutcome!)}</AlertTitle>
            <AlertDescription>
              {messageFor(lastOutcome!, permState)}
            </AlertDescription>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                onClick={enableClipboardSync}
                size="sm"
                className="bg-amber text-bone-50 hover:bg-amber-dark"
              >
                <Clipboard /> Try again
              </Button>
              <Button onClick={manualCopy} size="sm" variant="outline" disabled={!text}>
                <Copy /> Copy now
              </Button>
              {permState === "denied" && (
                <Button asChild size="sm" variant="ghost">
                  <a
                    href="https://support.google.com/chrome/answer/114662"
                    target="_blank"
                    rel="noreferrer"
                  >
                    How to reset site permissions
                  </a>
                </Button>
              )}
            </div>
          </Alert>
        )}

        <div
          className={cn(
            "relative rounded-md border bg-muted/40 transition-shadow",
            updateFlash && "ring-2 ring-ring/50 shadow-[0_0_0_4px_hsl(var(--ring)/0.08)]"
          )}
        >
          <ScrollArea className="h-[320px] w-full">
            <div className="px-5 py-4 font-mono text-[13.5px] leading-[1.75] whitespace-pre-wrap">
              {text || (
                <span className="text-muted-foreground italic font-sans">
                  Waiting for the publisher to type something…
                </span>
              )}
            </div>
          </ScrollArea>
          {updateFlash && (
            <Badge
              variant="secondary"
              className="absolute top-3 right-3 font-mono text-[10px] uppercase tracking-[0.18em] gap-1 text-amber-dark dark:text-amber-soft"
            >
              <CheckCircle2 className="h-3 w-3" /> updated
            </Badge>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {lastUpdate ? `last update · ${new Date(lastUpdate).toLocaleTimeString()}` : "no updates yet"}
          </span>
          <Button variant="outline" onClick={manualCopy} disabled={!text} size="sm">
            <Copy /> Copy now
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function titleFor(o: ClipboardOutcome): string {
  if (o.ok) return "";
  switch (o.reason) {
    case "not_focused": return "Tab wasn't focused";
    case "denied": return "Clipboard permission denied";
    case "no_api": return "Clipboard API unavailable";
    default: return "Auto-copy was blocked";
  }
}

function messageFor(o: ClipboardOutcome, perm: string): string {
  if (o.ok) return "";
  if (o.reason === "not_focused") {
    return "Browsers only allow clipboard writes when this tab is focused. Click anywhere on the page, then try again.";
  }
  if (o.reason === "denied" || perm === "denied") {
    return "Site permission for clipboard was denied. You'll need to reset it from your browser's site settings (lock icon in the URL bar → Site settings → Clipboard → Allow), then click Try again.";
  }
  if (o.reason === "no_api") {
    return "This browser does not expose a clipboard API. Use the manual copy button.";
  }
  return o.message || "Browser blocked the silent write. Use the manual button below.";
}
