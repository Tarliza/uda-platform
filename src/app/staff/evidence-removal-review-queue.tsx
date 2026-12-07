import { createSupabaseServerClient } from "@/lib/supabase/server";
import { type EvidenceRemovalRequestRow } from "@/lib/uda-rpc";
import {
  completeApprovedEvidenceRemoval,
  decideEvidenceRemoval,
} from "./evidence-removal-actions";

const box = { padding: ".6rem", border: "1px solid #94a3b8", borderRadius: 6, width: "100%" } as const;
const button = { padding: ".6rem 1rem", background: "#10253D", color: "white", borderRadius: 6 } as const;
const formStyle = { display: "grid", gap: ".6rem", maxWidth: 560 } as const;

export async function EvidenceRemovalReviewQueue({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("list_uda_evidence_removal_requests", { p_limit: 50 });
  if (error) {
    console.error("[UDA evidence removal] queue unavailable", { code: error.code });
    return <section><h2>Private evidence removal</h2><p role="status">The review queue is unavailable.</p></section>;
  }
  const requests = (data ?? []) as EvidenceRemovalRequestRow[];
  return (
    <section aria-labelledby="evidence-removal-heading">
      <h2 id="evidence-removal-heading">Private evidence removal</h2>
      <p>Only confirmed private text attachments are affected. Approval requires a two-person authorization and recorded retention, appeal, safeguarding, and legal-hold checks. Project submissions and audit history are retained.</p>
      {requests.length === 0 ? <p>No pending or approved removal requests.</p> : (
        <ul>
          {requests.map((request) => (
            <li key={request.request_id} style={{ marginBlock: "1.5rem" }}>
              <p><strong>{request.status === "approved" ? "Approved; deletion pending" : "Pending review"}</strong></p>
              <p>Request <code>{request.request_id}</code> · submission <code>{request.submission_id}</code> · owner <code>{request.owner_id}</code></p>
              <p>Submitted {new Date(request.requested_at).toISOString()}</p>
              <blockquote>{request.reason}</blockquote>
              {request.status === "approved" ? (
                <form action={completeApprovedEvidenceRemoval} style={formStyle}>
                  <input type="hidden" name="requestId" value={request.request_id} />
                  <button type="submit" style={button}>Complete approved removal</button>
                </form>
              ) : (
                <details>
                  <summary>Record a disposition</summary>
                  <form action={decideEvidenceRemoval} style={formStyle}>
                    <input type="hidden" name="requestId" value={request.request_id} />
                    <div>
                      <label htmlFor={"removal-decision-" + request.request_id}>Decision</label>
                      <select id={"removal-decision-" + request.request_id} name="disposition" required style={box}>
                        <option value="approved">Approve removal</option>
                        <option value="rejected">Decline removal</option>
                      </select>
                    </div>
                    <label htmlFor={"removal-reason-" + request.request_id}>Decision rationale (20–500 characters)</label>
                    <textarea id={"removal-reason-" + request.request_id} name="reason" required minLength={20} maxLength={500} rows={3} style={box} />
                    <label htmlFor={"removal-approval-" + request.request_id}>Two-person approval ID for this request and decision</label>
                    <input id={"removal-approval-" + request.request_id} name="approval" required style={box} autoComplete="off" />
                    <fieldset>
                      <legend>Confirm each independent removal check (all required to approve)</legend>
                      <label><input type="checkbox" name="retentionCleared" /> Retention duties allow removal</label>
                      <label><input type="checkbox" name="appealsCleared" /> No unresolved appeal or preservation need remains</label>
                      <label><input type="checkbox" name="safeguardingCleared" /> Safeguarding review permits removal</label>
                      <label><input type="checkbox" name="legalHoldCleared" /> No legal hold applies</label>
                    </fieldset>
                    <button type="submit" style={button}>Record decision</button>
                  </form>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
