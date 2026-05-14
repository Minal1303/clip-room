"use client";
import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Users, CheckCircle2 } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import { ConnectionStatus } from "./connection-status";

const DEBOUNCE_MS = 250;

export function RoomEditor({
  roomId,
  initialText,
}: {
  roomId: string;
  initialText: string;
}) {
  const [text, setText] = useState(initialText);
  const [connected, setConnected] = useState(false);
  const [subscriberCount, setSubscriberCount] = useState(0);
  const [pushing, setPushing] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    const channel = supabase.channel(`presence:room:${roomId}`, {
      config: { presence: { key: "publisher" } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const subs = Object.keys(state).filter((k) => k.startsWith("sub_")).length;
        setSubscriberCount(subs);
      })
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") channel.track({ role: "publisher", at: Date.now() });
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  async function pushUpdate(value: string) {
    setPushing(true);
    setLastError(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}/update`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: value }),
        credentials: "same-origin",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setLastError(data.error || `error_${res.status}`);
      } else {
        setSavedAt(Date.now());
      }
    } catch (e) {
      setLastError(e instanceof Error ? e.message : "network_error");
    } finally {
      setPushing(false);
    }
  }

  function handleChange(value: string) {
    setText(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => pushUpdate(value), DEBOUNCE_MS);
  }

  return (
    <Card className="relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-amber/60 to-transparent" />
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <span className="eyebrow">Section 01 / Broadcast</span>
          <CardTitle>The newsroom</CardTitle>
          <CardDescription>Type freely. Each pause publishes to every listener.</CardDescription>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <ConnectionStatus connected={connected} />
          <Badge variant="outline" className="font-mono text-[10px] uppercase tracking-[0.18em] gap-1.5">
            <Users className="h-3 w-3" />
            <span className="tabular-nums">
              {subscriberCount}
              <span className="text-muted-foreground"> / 10</span>
            </span>
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Textarea
          value={text}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="Start typing — your audience is already here."
          className="min-h-[320px] font-mono text-[13.5px] leading-[1.7] resize-none"
          maxLength={50_000}
          autoFocus
        />
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono text-muted-foreground tabular-nums">
            {text.length.toLocaleString()} chars · {Math.ceil(text.length / 5)} words
          </span>
          <span className="font-mono uppercase tracking-[0.18em] flex items-center gap-2">
            {pushing ? (
              <span className="text-muted-foreground animate-pulse">publishing…</span>
            ) : lastError ? (
              <span className="text-destructive">error · {lastError}</span>
            ) : savedAt ? (
              <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" /> live
              </span>
            ) : (
              <span className="text-muted-foreground">idle</span>
            )}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
