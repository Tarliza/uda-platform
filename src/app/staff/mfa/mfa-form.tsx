"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type Enrollment = { factorId: string; qr: string; secret: string };
const input = { padding: ".8rem", border: "1px solid #94a3b8", borderRadius: 6 } as const;

export default function MfaForm() {
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const client = createSupabaseBrowserClient();
        const { data, error } = await client.auth.mfa.listFactors();
        if (cancelled) return;
        if (error) setMessage("Two-factor setup is unavailable. Please try again later.");
        else setFactorId(data.totp.find((f) => f.status === "verified")?.id ?? null);
      } catch {
        if (!cancelled) setMessage("Two-factor setup is unavailable. Please try again later.");
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  async function enroll() {
    setBusy(true); setMessage("");
    try {
      const client = createSupabaseBrowserClient();
      const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: "UDA staff authenticator" });
      if (error || !data) { setMessage("Two-factor enrollment could not be started."); return; }
      setEnrollment({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    } catch { setMessage("Two-factor enrollment could not be started."); } finally { setBusy(false); }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = enrollment?.factorId ?? factorId;
    if (!id || busy || !/^[0-9]{6}$/.test(code)) { setMessage("Enter the 6-digit code from your authenticator."); return; }
    setBusy(true); setMessage("");
    try {
      const client = createSupabaseBrowserClient();
      const { error } = await client.auth.mfa.challengeAndVerify({ factorId: id, code });
      if (error) { setMessage("That code was not accepted. Wait for the next code and try again."); return; }
      router.replace("/staff");
      router.refresh();
    } catch { setMessage("Verification is unavailable. Please try again later."); } finally { setBusy(false); setCode(""); }
  }

  if (!ready) return <p role="status">Loading…</p>;
  return (
    <div style={{ display: "grid", gap: "1rem", maxWidth: 440 }}>
      {!factorId && !enrollment ? (
        <>
          <p>Staff accounts need an authenticator app (TOTP). You have not set one up yet.</p>
          <button type="button" onClick={enroll} disabled={busy} style={{ padding: ".85rem", background: "#10253D", color: "white", borderRadius: 6 }}>
            Set up authenticator
          </button>
        </>
      ) : null}
      {enrollment ? (
        <div>
          <p>Scan this code with your authenticator app, or enter the key manually. Keep the key private.</p>
          {/* QR data URI comes from Supabase Auth for this signed-in user only. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enrollment.qr} alt="Authenticator setup QR code" width={200} height={200} />
          <p><code>{enrollment.secret}</code></p>
        </div>
      ) : null}
      {factorId || enrollment ? (
        <form onSubmit={verify} style={{ display: "grid", gap: "1rem" }}>
          <label htmlFor="uda-totp">6-digit code</label>
          <input id="uda-totp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
            required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} style={input} />
          <button type="submit" disabled={busy} style={{ padding: ".85rem", background: "#10253D", color: "white", borderRadius: 6 }}>
            {busy ? "Verifying…" : "Verify"}
          </button>
          <p>Verification lasts 15 minutes for privileged actions. After that you will be asked again.</p>
        </form>
      ) : null}
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
