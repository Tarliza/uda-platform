"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function UpdateForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (password.length < 12) { setMessage("Use at least 12 characters."); return; }
    if (password !== confirm) { setMessage("The two passwords do not match."); return; }
    setBusy(true); setMessage("");
    try {
      const client = createSupabaseBrowserClient();
      const { error } = await client.auth.updateUser({ password });
      if (error) { setMessage("The password could not be changed. Request a new reset link and try again."); return; }
      // Recovery rule: after a password change every session on every device is ended.
      await client.auth.signOut({ scope: "global" });
      router.replace("/sign-in?reset=done");
      router.refresh();
    } catch {
      setMessage("The password could not be changed. Please try again later.");
    } finally {
      setBusy(false); setPassword(""); setConfirm("");
    }
  }

  const style = { padding: ".8rem", border: "1px solid #94a3b8", borderRadius: 6 } as const;
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: "1rem", maxWidth: 440 }}>
      <label htmlFor="uda-new-password">New password (at least 12 characters)</label>
      <input id="uda-new-password" type="password" autoComplete="new-password" minLength={12} required
        value={password} onChange={(e) => setPassword(e.target.value)} style={style} />
      <label htmlFor="uda-confirm-password">Confirm new password</label>
      <input id="uda-confirm-password" type="password" autoComplete="new-password" minLength={12} required
        value={confirm} onChange={(e) => setConfirm(e.target.value)} style={style} />
      <button type="submit" disabled={busy} style={{ padding: ".85rem", background: "#10253D", color: "white", borderRadius: 6 }}>
        {busy ? "Saving…" : "Change password"}
      </button>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
