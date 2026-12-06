"use client";

import { useState, type FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function ForgotForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const client = createSupabaseBrowserClient();
      await client.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/auth/update-password`,
      });
    } catch {
      // Intentionally identical to success: never reveal whether an address has an account.
    } finally {
      setDone(true);
      setBusy(false);
    }
  }

  if (done) {
    return <p role="status">If an account exists for that email address, a reset link has been sent. The link expires soon and works once. Check your spam folder if it does not arrive.</p>;
  }
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: "1rem", maxWidth: 440 }}>
      <label htmlFor="uda-reset-email">Email</label>
      <input id="uda-reset-email" type="email" autoComplete="username" required value={email}
        onChange={(e) => setEmail(e.target.value)} style={{ padding: ".8rem", border: "1px solid #94a3b8", borderRadius: 6 }} />
      <button type="submit" disabled={busy} style={{ padding: ".85rem", background: "#10253D", color: "white", borderRadius: 6 }}>
        {busy ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
