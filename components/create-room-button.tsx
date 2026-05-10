"use client";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ArrowRight, Loader2 } from "lucide-react";
import type { CreateRoomResponse } from "@/lib/types";

export function CreateRoomButton() {
  const router = useRouter();
  const createRoom = useMutation({
    mutationFn: async (): Promise<CreateRoomResponse> => {
      const res = await fetch("/api/rooms", {
        method: "POST",
        credentials: "same-origin",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `error_${res.status}`);
      }
      return res.json();
    },
    onSuccess: (data) => router.push(data.publisherUrl),
  });

  return (
    <div className="space-y-3">
      <Button
        size="lg"
        className="w-full sm:w-auto group bg-amber text-bone-50 hover:bg-amber-dark"
        disabled={createRoom.isPending}
        onClick={() => createRoom.mutate()}
      >
        {createRoom.isPending ? (
          <>
            <Loader2 className="animate-spin" /> Opening room…
          </>
        ) : (
          <>
            Open a new room
            <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
          </>
        )}
      </Button>
      {createRoom.error && (
        <p className="text-sm text-destructive">
          Couldn&apos;t open a room: {(createRoom.error as Error).message}
        </p>
      )}
    </div>
  );
}
