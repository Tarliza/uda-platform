/**
 * UDA Works W6 independent release decision engine.
 * Evidence belongs to an authorized release reviewer, NOT feature flags,
 * browser claims or pull-request comments. Default always NO-GO.
 */
export const W6_REQUIRED_GATES = Object.freeze([
  "w1ServiceCatalogueApproved",
  "w1VisualAndMobileAccepted",
  "w2PrivacyNoticeAndRetentionApproved",
  "w2RealAuthAndRlsIntegrationPassed",
  "w2AntiAbuseAndStaffResponseTested",
  "w3CommercialTermsAndSellerApproved",
  "w3QuoteIssuanceAndClientAcceptancePassed",
  "w4ContributorSafeguardsAndRevocationPassed",
  "w4ClientSignoffAndPrivateFilesPassed",
  "w5LegalTaxPaymentPolicyApproved",
  "w5PaymentProviderSandboxReconciled",
  "w5HandoverAndSupportAccepted",
  "securityThreatModelAndIndependentReviewPassed",
  "accessibilityMobileAndOfflineAccepted",
  "backupRestoreAndRollbackRehearsed",
  "productionObservabilityAndIncidentOwnerApproved",
  "signedFounderReleaseApproval",
]);
const hexSha=/^[a-f\d]{40}$/;
const evidenceRef=/^https:\/\/[^\s<>]{10,1000}$/;
export function evaluateWorksRelease(input){
  if(!input||typeof input!=="object"||Array.isArray(input))
    return {ready:false,reason:"invalid_input",missing:[...W6_REQUIRED_GATES]};
  const {headSha,evidence,reviewer,reviewedAt}=input;
  if(typeof headSha!=="string"||!hexSha.test(headSha))
    return {ready:false,reason:"unreviewed_commit",missing:[...W6_REQUIRED_GATES]};
  const owner=reviewer && typeof reviewer==="object" && !Array.isArray(reviewer)
    && typeof reviewer.id==="string" && reviewer.id.trim().length>=3
    && reviewer.independent===true && reviewer.authorized===true;
  if(!owner||typeof reviewedAt!=="string"||Number.isNaN(Date.parse(reviewedAt)))
    return {ready:false,reason:"unauthorized_review",missing:[...W6_REQUIRED_GATES]};
  if(!evidence||typeof evidence!=="object"||Array.isArray(evidence))
    return {ready:false,reason:"missing_evidence",missing:[...W6_REQUIRED_GATES]};
  const missing=W6_REQUIRED_GATES.filter(g=>{
    const item=evidence[g];
    return !item||typeof item!=="object"||Array.isArray(item)
      ||item.passed!==true||!evidenceRef.test(item.url)
      ||item.commit!==headSha
      ||typeof item.checkedAt!=="string"||Number.isNaN(Date.parse(item.checkedAt))
      ||Date.parse(item.checkedAt)>Date.parse(reviewedAt);
  });
  return {ready:missing.length===0,reason:missing.length===0?"evidence_complete":"release_gates_missing",missing};
}
export function summarizeReleaseDecision(input) {
  const result=evaluateWorksRelease(input);
  return {
    status:result.ready?"REVIEWABLE_FOR_HUMAN_APPROVAL":"NO_GO",
    exactHead:typeof input?.headSha==="string"?input.headSha:null,
    required:W6_REQUIRED_GATES.length,
    passed:W6_REQUIRED_GATES.length-result.missing.length,
    blockingGates:result.missing,
    note:result.ready
      ?"Technical evidence complete; deployment still needs separate authorized change action."
      :"Do not merge, deploy, change database grants, enable client intake or payment features.",
  };
}
