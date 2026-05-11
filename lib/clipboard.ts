"use client";

export type ClipboardOutcome =
  | { ok: true }
  | { ok: false; reason: "no_api" | "not_focused" | "denied" | "unknown"; message?: string };

export async function writeClipboard(text: string): Promise<boolean> {
  return (await writeClipboardDetailed(text)).ok;
}

export async function writeClipboardDetailed(text: string): Promise<ClipboardOutcome> {
  if (typeof navigator === "undefined" || !navigator.clipboard) {
    return { ok: false, reason: "no_api" };
  }
  try {
    await navigator.clipboard.writeText(text);
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (typeof document !== "undefined" && !document.hasFocus()) {
      return { ok: false, reason: "not_focused", message: msg };
    }
    if (msg.toLowerCase().includes("denied") || msg.toLowerCase().includes("permission")) {
      return { ok: false, reason: "denied", message: msg };
    }
    return { ok: false, reason: "unknown", message: msg };
  }
}

export async function clipboardPermissionState(): Promise<"granted" | "denied" | "prompt" | "unknown"> {
  try {
    if (typeof navigator === "undefined" || !navigator.permissions) return "unknown";
    const res = await navigator.permissions.query({ name: "clipboard-write" as PermissionName });
    return res.state as "granted" | "denied" | "prompt";
  } catch {
    return "unknown";
  }
}
