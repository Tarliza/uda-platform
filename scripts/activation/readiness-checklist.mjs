/**
 * UDA activation release-readiness checklist.
 *
 * This is an OFFLINE planning aid, not an authorization service.
 * Callers may supply synthetic scenario flags, but NONE are trusted credentials.
 * This function never authorizes activation or changes account state.
 *
 * A1 approved risk-based governance and A2 automation-first design are distinct
 * from proof of the remaining legal/operational/technical release gates.
 */
export const REQUIRED_RELEASE_GATES = Object.freeze([
  { id: "A1-operations", description: "Approver appointment, delegation, escalation and revocation rules approved" },
  { id: "A2-evidence", description: "Adult evidence categories, verifier authority, access, notice and retention approved" },
  { id: "A2-E0", description: "Raw DOB handling, screening-result retention and correction policy approved" },
  { id: "A3", description: "Guardian and legal safeguards reviewed; minor cases blocked until separately authorized" },
  { id: "A4", description: "Dual-audience initial-release design approved; real minor activation remains blocked until A3 child safeguards, separate authorization and tests are complete" },
  { id: "A5", description: "Privileged MFA assurance, enrollment and recovery implemented and tested" },
  { id: "A6", description: "Immutable audit, access restrictions, incident handling and retention reviewed and tested" },
  { id: "A7", description: "Restriction, suspension, reinstatement and appeal permissions decided and tested" },
  { id: "A8", description: "Environment protection and hosted migration history reconciled and tested" },
  { id: "testing", description: "Synthetic negative tests, JWT/RLS tests and independent security review passed" },
]);
export function inspectActivationReleaseReadiness(completedGateIds = []) {
  const complete = new Set(Array.isArray(completedGateIds) ? completedGateIds : []);
  const blocked = REQUIRED_RELEASE_GATES.filter((gate) => !complete.has(gate.id))
    .map(({ id, description }) => ({ id, description }));
  // Deliberate fail-closed: even an all-checked synthetic test is not a permit
  // to activate accounts. Only a separate audited service under approved policy
  // could ever perform an activation transition.
  return {
    activationAuthorized: false,
    blocked,
    readyForReview: blocked.length === 0,
    note: "Planning only: no live activation capability exists",
  };
}
