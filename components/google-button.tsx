"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import { Loader2 } from "lucide-react";

function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path fill="#EA4335" d="M12 10.2v3.94h5.5c-.24 1.43-1.7 4.2-5.5 4.2-3.31 0-6.01-2.74-6.01-6.12s2.7-6.12 6.01-6.12c1.88 0 3.14.8 3.86 1.49l2.63-2.53C16.84 3.6 14.66 2.6 12 2.6 6.95 2.6 2.86 6.69 2.86 11.74S6.95 20.88 12 20.88c6.93 0 9.14-4.86 9.14-7.36 0-.5-.05-.88-.12-1.32H12z"/>
      <path fill="#FBBC05" d="M3.88 7.39 1.2 5.4A10.95 10.95 0 0 0 .14 11.74c0 1.78.42 3.46 1.16 4.94l2.86-2.22a7.45 7.45 0 0 1-.36-2.72c0-.97.16-1.9.46-2.78l-.38-1.57z"/>
      <path fill="#34A853" d="M12 20.88c2.94 0 5.4-.98 7.2-2.66l-3.43-2.66c-.93.65-2.18 1.1-3.77 1.1-2.9 0-5.36-1.95-6.24-4.6L2.9 14.32C4.7 18.06 8.04 20.88 12 20.88z"/>
      <path fill="#4285F4" d="M21.14 13.52c.07-.44.12-.82.12-1.32 0-.45-.04-.86-.1-1.26H12V14.14h5.5c-.24 1.43-1.7 4.2-5.5 4.2v0c2.42 0 3.85-.99 4.62-1.64l3.43 2.66c1.5-1.4 2.41-3.43 2.41-5.84z"/>
    </svg>
  );
}

export function GoogleButton({ next = "/" }: { next?: string }) {
  const [loading, setLoading] = useState(false);

  async function signIn() {
    setLoading(true);
    const supabase = getSupabaseBrowser();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: { access_type: "offline", prompt: "consent" },
      },
    });
    if (error) {
      setLoading(false);
      console.error(error);
    }
  }

  return (
    <Button onClick={signIn} disabled={loading} size="lg" variant="outline" className="w-full">
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <GoogleLogo className="h-4 w-4" />
      )}
      Continue with Google
    </Button>
  );
}
