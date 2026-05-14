"use client";
import { Badge } from "@/components/ui/badge";
import { Wifi, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function ConnectionStatus({ connected }: { connected: boolean }) {
  return (
    <Badge
      variant={connected ? "secondary" : "outline"}
      className={cn(
        "font-mono text-[10px] uppercase tracking-[0.18em] gap-1.5",
        connected ? "text-emerald-700 dark:text-emerald-400" : "text-amber-dark dark:text-amber-soft"
      )}
    >
      <span className="relative flex h-1.5 w-1.5">
        {connected && (
          <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500/50 animate-ping" />
        )}
        <span
          className={cn(
            "relative inline-flex h-1.5 w-1.5 rounded-full",
            connected ? "bg-emerald-500" : "bg-amber"
          )}
        />
      </span>
      {connected ? "Live" : "Reconnecting"}
      {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
    </Badge>
  );
}
