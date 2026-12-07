import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { useId } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PATHWAY_TITLES, type AccountRow, type ApprovalRow, type AuditRow, type CandidateRow, type CertificateRow, type FlagRow } from "@/lib/uda-rpc";
import {
  appointStaff, approveApproval, decideAppeal, issueCertificate, raiseCertificateDisputeAsStaff,
  completeMfaRecovery, recordMemberIdentity, requestApproval, resolveCertificateDispute,
  revokeCertificate, revokeStaff, setAccountStatus, setFeatureFlag, verifyAdult,
} from "./actions";
import { EvidenceRemovalReviewQueue } from "./evidence-removal-review-queue";

// Authorization must always reflect the latest database state; never cache.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Staff dashboard (development)", robots: { index: false, follow: false } };

const box = { padding: ".6rem", border: "1px solid #94a3b8", borderRadius: 6, width: "100%" } as const;
const btn = { padding: ".6rem 1rem", background: "#10253D", color: "white", borderRadius: 6 } as const;
const grid = { display: "grid", gap: ".6rem", maxWidth: 560 } as const;
const short = (id: string) => id.slice(0, 8);

function Field({ name, label, area, placeholder }: { name: string; label: string; area?: boolean; placeholder?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {area
        ? <textarea id={id} name={name} required rows={3} style={box} placeholder={placeholder} />
        : <input id={id} name={name} required style={box} placeholder={placeholder} autoComplete="off" />}
    </div>
  );
}

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const { notice, error } = await searchParams;
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    redirect("/sign-in");
  }
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.is_anonymous) redirect("/sign-in");

  // UX only. The database independently enforces a TOTP verification within the last 15 minutes.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") {
    return (
      <section className="container" style={{ paddingBlock: "4rem", maxWidth: 720 }}>
        <h1>Staff dashboard</h1>
        <p role="status">Privileged staff tools need two-factor verification. <Link href="/staff/mfa">Verify now</Link>.</p>
      </section>
    );
  }

  const [approvals, accounts, flags, audit, certs, candidates, appeals, decisions] = await Promise.all([
    supabase.rpc("list_uda_open_approvals"),
    supabase.rpc("list_uda_accounts", { p_limit: 100 }),
    supabase.rpc("list_uda_feature_flags"),
    supabase.rpc("list_uda_audit", { p_limit: 50 }),
    supabase.rpc("list_uda_certificates", { p_limit: 100 }),
    supabase.rpc("list_uda_certificate_candidates"),
    supabase.from("uda_project_assessment_appeals").select("id,reason"),
    supabase.from("uda_project_appeal_decisions").select("appeal_id"),
  ]);

  // If even the broadest staff read is refused, this account is not staff or the TOTP check is stale.
  if (approvals.error) {
    console.warn("[UDA staff] access refused", { code: approvals.error.code });
    return (
      <section className="container" style={{ paddingBlock: "4rem", maxWidth: 720 }}>
        <h1>Staff dashboard</h1>
        <div role="status">
          <p>You are not authorized to use staff tools, or your two-factor verification is older than 15 minutes.</p>
          <p><Link href="/staff/mfa">Verify again</Link> · <Link href="/member">Back to your workspace</Link></p>
        </div>
      </section>
    );
  }

  const approvalRows = (approvals.data ?? []) as ApprovalRow[];
  const accountRows = (accounts.data ?? []) as AccountRow[];
  const flagRows = (flags.data ?? []) as FlagRow[];
  const auditRows = (audit.data ?? []) as AuditRow[];
  const certRows = (certs.data ?? []) as CertificateRow[];
  const candidateRows = (candidates.data ?? []) as CandidateRow[];
  const decided = new Set((decisions.data ?? []).map((d) => d.appeal_id));
  const openAppeals = (appeals.data ?? []).filter((a) => !decided.has(a.id));

  return (
    <section className="container" style={{ paddingBlock: "3rem", maxWidth: 960 }}>
      <h1>UDA staff dashboard</h1>
      <p>Every action below is checked by the database: your staff role, a two-factor verification no older than 15 minutes, and, for sensitive changes, an unused approval from a different staff member. All actions are recorded in the audit history.</p>
      {notice ? <p role="status"><strong>{notice}</strong></p> : null}
      {error ? <p role="alert"><strong>{error}</strong></p> : null}

      <h2>Two-person approvals</h2>
      <p>One staff member requests an approval for an exact action and target. A different staff member approves it. The requester then uses it once within 24 hours.</p>
      <form action={requestApproval} style={grid}>
        <div>
          <label htmlFor="ra-action">Action</label>
          <select id="ra-action" name="action" style={box} required>
            {["staff_appointment", "staff_revocation", "adult_verification", "account_reactivation", "feature_flag_change", "certificate_issuance", "certificate_revocation", "appeal_decision", "mfa_recovery", "identity_recording", "evidence_removal_disposition"].map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <Field name="target" label="Exact target" placeholder="e.g. cloud_progress:true, a member ID, member-id:role, an assessment ID" />
        <button type="submit" style={btn}>Request approval</button>
      </form>
      <table>
        <thead><tr><th scope="col">Approval</th><th scope="col">Action</th><th scope="col">Target</th><th scope="col">Status</th><th scope="col">Expires</th><th scope="col"><span className="sr-only">Act</span></th></tr></thead>
        <tbody>
          {approvalRows.map((a) => (
            <tr key={a.id}>
              <td><code>{a.id}</code></td><td>{a.action_key}</td><td>{a.target_id}</td>
              <td>{a.approved ? "approved, unused" : "awaiting a second person"}</td>
              <td>{new Date(a.expires_at).toISOString().slice(0, 16).replace("T", " ")} UTC</td>
              <td>{!a.approved && a.requested_by !== user.id ? (
                <form action={approveApproval}><input type="hidden" name="id" value={a.id} /><button type="submit" style={btn}>Approve</button></form>
              ) : null}</td>
            </tr>
          ))}
          {approvalRows.length === 0 ? <tr><td colSpan={6}>No open approvals.</td></tr> : null}
        </tbody>
      </table>

      <h2>Feature activation</h2>
      <p>All private features start disabled. Minor private access and public registration cannot be enabled by this release.</p>
      {flags.error ? <p>Feature flags are visible to leadership administrators and security investigators only.</p> : (
        <ul>{flagRows.map((f) => <li key={f.flag_key}><code>{f.flag_key}</code>: <strong>{f.enabled ? "enabled" : "disabled"}</strong></li>)}</ul>
      )}
      <details><summary>Change a feature flag</summary>
        <form action={setFeatureFlag} style={grid}>
          <div>
            <label htmlFor="flag-name">Flag</label>
            <select id="flag-name" name="flag" style={box} required>
              {["learner_sign_in", "cloud_progress", "project_submissions", "assessments", "appeals", "certificates", "certificate_verification", "minor_private_access", "public_registration", "trusted_identity_recording", "evidence_removal_disposition"].map((flag) => <option key={flag}>{flag}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="flag-enabled">Enabled</label>
            <select id="flag-enabled" name="enabled" style={box} required><option value="false">false</option><option value="true">true</option></select>
          </div>
          <Field name="approval" label="Approval ID" />
          <button type="submit" style={btn}>Apply change</button>
        </form>
      </details>

      <h2>Accounts and identity</h2>
      {accounts.error ? <p>Account lists are visible to leadership administrators and safeguarding officers only.</p> : (
        <table>
          <thead><tr><th scope="col">Username</th><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Age group</th><th scope="col">Adult verified</th><th scope="col">ID</th></tr></thead>
          <tbody>{accountRows.map((a) => (
            <tr key={a.user_id}>
              <td>{a.username}</td><td>{a.is_minor ? "username only" : (a.legal_name ?? "not shown")}</td>
              <td>{a.account_status}</td><td>{a.is_minor ? "minor" : "adult"}</td><td>{a.adult_verified ? "yes" : "no"}</td><td><code>{a.user_id}</code></td>
            </tr>))}</tbody>
        </table>
      )}
      <details><summary>Verify an adult (manual identity and age evidence recorded by trusted provisioning)</summary>
        <form action={verifyAdult} style={grid}><Field name="target" label="Member ID" /><Field name="approval" label="Approval ID" /><button type="submit" style={btn}>Verify adult</button></form>
      </details>
      <details>
        <summary>Record manually verified adult identity</summary>
        {process.env.UDA_TRUSTED_IDENTITY_RECORDING_PILOT === "1" ? (
          <>
            <p>Use only after an approved identity-check procedure. This writes protected identity data and does not activate the pending account.</p>
            <form action={recordMemberIdentity} style={grid}>
              <Field name="target" label="Pending member ID" />
              <Field name="legalName" label="Verified legal name" />
              <div><label htmlFor="identity-date-of-birth">Verified date of birth</label><input id="identity-date-of-birth" name="dateOfBirth" type="date" required style={box} autoComplete="bday" /></div>
              <Field name="approval" label="Identity-recording approval ID" />
              <button type="submit" style={btn}>Record identity privately</button>
            </form>
          </>
        ) : <p role="status">Unavailable. The trusted identity-recording pilot remains disabled.</p>}
      </details>
      <details><summary>Suspend, restrict or reactivate an account</summary>
        <form action={setAccountStatus} style={grid}>
          <Field name="target" label="Member ID" />
          <div><label htmlFor="as-status">New status</label><select id="as-status" name="status" style={box}><option>suspended</option><option>restricted</option><option>active</option></select></div>
          <Field name="reason" label="Recorded reason (20 to 500 characters)" area />
          <div><label htmlFor="as-approval">Approval ID (required only to reactivate)</label><input id="as-approval" name="approval" style={box} autoComplete="off" /></div>
          <button type="submit" style={btn}>Apply status</button>
        </form>
      </details>
      <details><summary>Appoint or revoke a staff role</summary>
        <form action={appointStaff} style={grid}><Field name="target" label="Member ID" /><Field name="role" label="Role (verified_mentor, safeguarding_officer, security_investigator, leadership_admin)" /><Field name="approval" label="Approval ID" /><button type="submit" style={btn}>Appoint</button></form>
        <form action={revokeStaff} style={grid}><Field name="target" label="Member ID" /><Field name="role" label="Role" /><Field name="approval" label="Approval ID" /><button type="submit" style={btn}>Revoke</button></form>
      </details>
      <details><summary>Record MFA recovery</summary>
        <p>After identity checks, factor removal and global session sign-out, record the completed recovery with its approved two-person authorization.</p>
        <form action={completeMfaRecovery} style={grid}>
          <Field name="target" label="Member ID" /><Field name="approval" label="MFA recovery approval ID" />
          <button type="submit" style={btn}>Record recovery</button>
        </form>
      </details>

      <h2>Assessment appeals</h2>
      <p>An independent reviewer, not involved in the original assessment or verification, decides with a recorded rationale. An upheld appeal authorizes one reassessment by a different assessor and verifier.</p>
      {appeals.error ? <p>Appeals are visible to authorized reviewers only.</p> : (
        <ul>{openAppeals.map((a) => <li key={a.id}><code>{a.id}</code> — {a.reason.slice(0, 160)}</li>)}
          {openAppeals.length === 0 ? <li>No undecided appeals.</li> : null}</ul>
      )}
      <details><summary>Decide an appeal</summary>
        <form action={decideAppeal} style={grid}>
          <Field name="appeal" label="Appeal ID" />
          <div><label htmlFor="da-outcome">Outcome</label><select id="da-outcome" name="outcome" style={box}><option value="dismissed">dismissed</option><option value="upheld_reassessment">upheld_reassessment</option></select></div>
          <Field name="rationale" label="Recorded rationale (40 to 2000 characters)" area /><Field name="approval" label="Approval ID" />
          <button type="submit" style={btn}>Record decision</button>
        </form>
      </details>

      <EvidenceRemovalReviewQueue
        enabled={process.env.UDA_EVIDENCE_REMOVAL_DISPOSITION_PILOT === "1" &&
          process.env.UDA_EVIDENCE_REMOVAL_REQUEST_PILOT === "1" &&
          process.env.UDA_PRIVATE_STORAGE_PILOT === "1" &&
          process.env.UDA_PROJECT_SUBMISSIONS_PILOT === "1"}
      />

      <h2>Certificates</h2>
      <p>Certificates are issued only for competency evidence verified as sufficient by an independent verifier, never because lessons were marked complete. UDA certificates are not accredited qualifications.</p>
      <h3>Ready to certify</h3>
      {candidates.error ? <p>Visible to leadership administrators only.</p> : (
        <ul>{candidateRows.map((c) => <li key={c.assessment_id}>{c.username}: {PATHWAY_TITLES[c.pathway_key] ?? c.pathway_key} — assessment <code>{c.assessment_id}</code></li>)}
          {candidateRows.length === 0 ? <li>No qualifying assessments awaiting a certificate.</li> : null}</ul>
      )}
      <details><summary>Issue a certificate</summary>
        <form action={issueCertificate} style={grid}><Field name="assessment" label="Assessment ID" /><Field name="approval" label="Approval ID" /><button type="submit" style={btn}>Issue</button></form>
      </details>
      <h3>Issued certificates</h3>
      <table>
        <thead><tr><th scope="col">Code</th><th scope="col">Holder</th><th scope="col">Pathway</th><th scope="col">Status</th><th scope="col">Open dispute</th></tr></thead>
        <tbody>{certRows.map((c) => (
          <tr key={c.id}><td><code>{c.certificate_code}</code><br />ID <code>{c.id}</code></td><td>{c.username}</td>
            <td>{PATHWAY_TITLES[c.pathway_key] ?? c.pathway_key}</td><td>{c.status}</td><td>{c.open_dispute ? <code>{short(c.open_dispute)}…</code> : "none"}</td></tr>))}
          {certRows.length === 0 ? <tr><td colSpan={5}>No certificates issued.</td></tr> : null}</tbody>
      </table>
      <details><summary>Open a dispute, resolve a dispute, or revoke a certificate</summary>
        <form action={raiseCertificateDisputeAsStaff} style={grid}><Field name="certificate" label="Certificate ID" /><Field name="reason" label="Reason (20 to 2000 characters)" area /><button type="submit" style={btn}>Open dispute</button></form>
        <form action={resolveCertificateDispute} style={grid}>
          <Field name="dispute" label="Dispute ID" />
          <div><label htmlFor="rd-outcome">Outcome</label><select id="rd-outcome" name="outcome" style={box}><option value="dismissed">dismissed (restores certificate)</option><option value="revoked">revoked</option></select></div>
          <Field name="rationale" label="Recorded rationale" area /><Field name="approval" label="Approval ID" /><button type="submit" style={btn}>Resolve dispute</button>
        </form>
        <form action={revokeCertificate} style={grid}><Field name="certificate" label="Certificate ID" /><Field name="reason" label="Reason (20 to 1000 characters)" area /><Field name="approval" label="Approval ID" /><button type="submit" style={btn}>Revoke certificate</button></form>
      </details>

      <h2>Audit history</h2>
      {audit.error ? <p>The audit history is visible to leadership administrators and security investigators only.</p> : (
        <table>
          <thead><tr><th scope="col">When (UTC)</th><th scope="col">Actor</th><th scope="col">Action</th><th scope="col">Target</th></tr></thead>
          <tbody>{auditRows.map((a) => (
            <tr key={a.id}><td>{new Date(a.recorded_at).toISOString().slice(0, 19).replace("T", " ")}</td><td><code>{short(a.actor_id)}…</code></td><td>{a.action}</td><td>{a.target_type}: <code>{a.target_id.slice(0, 24)}</code></td></tr>))}</tbody>
        </table>
      )}
      <p><Link href="/member">Back to your workspace</Link></p>
    </section>
  );
}
