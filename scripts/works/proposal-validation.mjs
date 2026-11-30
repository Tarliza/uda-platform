/**
 * UDA Works W3 — a proposal is a versioned written scope, not an invoice,
 * binding contract, automatic project assignment, or approval to take payment.
 * This validation contract does NOT prove any human has agreed to the terms.
 */
export const W3_CURRENCY = "ZAR";
export const W3_PROPOSAL_STATES = Object.freeze(["draft","issued","accepted","declined","expired","superseded"]);
const text = (value, min, max) => typeof value === "string" && value.trim().length >= min && value.trim().length <= max;
const allowedKeys = new Set(["title","summary","deliverables","exclusions","dependencies",
  "milestones","revisionsIncluded","supportDays","priceCents","thirdPartyCostsCents",
  "currency","validUntil","termsVersion","privacyVersion"]);
const isAmount = v => Number.isSafeInteger(v) && v >= 0 && v <= 100_000_000_00;
const fieldList = (values, min, max, count) => Array.isArray(values) &&
  values.length >= 1 && values.length <= count &&
  values.every(v => text(v,min,max));
export function validateProposalDraft(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return {ok:false, reason:"invalid_body"};
  if (Object.keys(raw).some(key => !allowedKeys.has(key)))
    return {ok:false, reason:"unexpected_fields"};
  if (!text(raw.title,5,120) || !text(raw.summary,30,1200) ||
      !fieldList(raw.deliverables,8,400,15) ||
      !fieldList(raw.exclusions,8,400,15) ||
      !fieldList(raw.dependencies,8,400,15))
    return {ok:false, reason:"incomplete_scope"};
  if (!Array.isArray(raw.milestones) || raw.milestones.length < 1 ||
      raw.milestones.length > 10 ||
      !raw.milestones.every((v,i) => v && typeof v === "object" && !Array.isArray(v) &&
        Object.keys(v).every(k => ["label","acceptanceCriteria","sequence"].includes(k)) &&
        v.sequence === i+1 && text(v.label,5,120) &&
        text(v.acceptanceCriteria,12,500)))
    return {ok:false, reason:"invalid_milestones"};
  if (!Number.isSafeInteger(raw.revisionsIncluded) ||
      raw.revisionsIncluded < 0 || raw.revisionsIncluded > 20 ||
      !Number.isSafeInteger(raw.supportDays) ||
      raw.supportDays < 0 || raw.supportDays > 365 ||
      !isAmount(raw.priceCents) || !isAmount(raw.thirdPartyCostsCents) ||
      raw.currency !== W3_CURRENCY)
    return {ok:false, reason:"invalid_commercial_terms"};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(raw.validUntil ?? "")) ||
      Number.isNaN(Date.parse(raw.validUntil+"T00:00:00Z")) ||
      !text(raw.termsVersion,3,64) || !text(raw.privacyVersion,3,64))
    return {ok:false, reason:"invalid_terms_or_expiry"};
  return {ok:true, value:{
    ...raw,
    title:raw.title.trim(),summary:raw.summary.trim(),
    deliverables:raw.deliverables.map(s=>s.trim()),
    exclusions:raw.exclusions.map(s=>s.trim()),
    dependencies:raw.dependencies.map(s=>s.trim()),
  }};
}
export function evaluateProposalAcceptance({proposal,now,clientConsent,clientIdentityVerified,clientApprovalEvidence,leadApproved,capacityApproved}) {
  if (!proposal || proposal.status !== "issued") return {ok:false,reason:"proposal_not_issued"};
  if (!Number.isSafeInteger(proposal.version) || proposal.version < 1 ||
      !text(proposal.scopeDigest,64,64) || !/^[a-f0-9]{64}$/.test(proposal.scopeDigest))
    return {ok:false,reason:"invalid_version"};
  if (typeof now !== "string" || Number.isNaN(Date.parse(now)) ||
      typeof proposal.validUntil !== "string" ||
      Number.isNaN(Date.parse(proposal.validUntil+"T23:59:59Z")) ||
      Date.parse(now) > Date.parse(proposal.validUntil+"T23:59:59Z"))
    return {ok:false,reason:"expired_or_invalid_clock"};
  if (clientIdentityVerified !== true || clientConsent !== true ||
      !text(clientApprovalEvidence,12,500))
    return {ok:false,reason:"client_evidence_missing"};
  if (leadApproved !== true || capacityApproved !== true)
    return {ok:false,reason:"operator_approval_missing"};
  return {ok:true,reason:"ready_for_trusted_atomic_recording"};
}
