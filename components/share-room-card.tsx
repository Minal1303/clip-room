"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Copy, Check, Link as LinkIcon } from "lucide-react";
import { writeClipboard } from "@/lib/clipboard";

export function ShareRoomCard({ subscriberUrl }: { subscriberUrl: string }) {
  const [copied, setCopied] = useState(false);
  const fullUrl =
    typeof window !== "undefined" ? new URL(subscriberUrl, window.location.origin).toString() : subscriberUrl;

  async function handleCopy() {
    const ok = await writeClipboard(fullUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  }

  return (
    <Card>
      <CardHeader>
        <span className="eyebrow flex items-center gap-2">
          <LinkIcon className="h-3 w-3" /> Section 03 / Invite
        </span>
        <CardTitle>Hand this link to your readers</CardTitle>
        <CardDescription>
          Up to ten listeners. The publisher link stays with you — never share it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input
            readOnly
            value={fullUrl}
            className="font-mono text-sm"
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button onClick={handleCopy} variant="default">
            {copied ? <Check /> : <Copy />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          tip · keep this tab open while broadcasting
        </p>
      </CardContent>
    </Card>
  );
}
