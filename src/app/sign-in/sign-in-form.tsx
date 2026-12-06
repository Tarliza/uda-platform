"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function SignInForm({ notice }: { notice: "reset-done" | "link-invalid" | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const client = createSupabaseBrowserClient();
      const { error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        // Avoid exposing whether an account exists, is suspended or unverified.
        setMessage("Sign-in could not be completed. Check your details or contact UDA support.");
        return;
      }
      router.replace("/member");
      router.refresh();
    } catch {
      setMessage("Sign-in is unavailable. Please try again later.");
    } finally {
      setBusy(false);
      setPassword("");
    }
  }

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: "1rem", maxWidth: 440 }}>
      <label htmlFor="uda-email">Email</label>
      <input id="uda-email" type="email" autoComplete="username" required
        value={email} onChange={(event) => setEmail(event.target.value)}
        style={{ padding: ".8rem", border: "1px solid #94a3b8", borderRadius: 6 }} />
      <label htmlFor="uda-password">Password</label>
      <input id="uda-password" type="password" autoComplete="current-password"
        required value={password}
        onChange={(event) => setPassword(event.target.value)}
        style={{ padding: ".8rem", border: "1px solid #94a3b8", borderRadius: 6 }} />
      <button type="submit" disabled={busy}
        style={{ padding: ".85rem", background: "#10253D", color: "white", borderRadius: 6 }}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
      {message && <p role="alert">{message}</p>}
      {notice === "reset-done" ? <p role="status">Your password was changed and all sessions were ended. Sign in with the new password.</p> : null}
      {notice === "link-invalid" ? <p role="alert">That link is invalid or has expired. Request a new one.</p> : null}
      <p><Link href="/sign-in/forgot">Forgot your password?</Link></p>
      <p>New account creation is not available yet.</p>
    </form>
  );
}
