/**
 * W4 supervised project delivery contract. Pure advisory validation only:
 * real identity, verified skills, conflict declarations and grants MUST
 * originate from trusted server/database records, never client input.
 */
export const DELIVERY_STATUSES = Object.freeze([
 "planned","in_progress","internal_review","client_review","approved","blocked",
]);
const hasText=(value,min,max)=>typeof value==="string"&&value.trim().length>=min&&value.trim().length<=max;
const validId=value=>typeof value==="string"&&/^[a-zA-Z0-9_-]{3,64}$/.test(value);

export function evaluateTeamAssignment(input) {
 if (!input||typeof input!=="object"||Array.isArray(input)) return {ok:false,reason:"invalid_input"};
 const {projectStage,candidate,supervisor,skillsRequired,conflictReviewed,independentApproval,reason}=input;
 if (projectStage!=="delivery") return {ok:false,reason:"project_not_authorized"};
 if (!candidate||!supervisor||!validId(candidate.id)||!validId(supervisor.id)||
     candidate.id===supervisor.id) return {ok:false,reason:"invalid_people"};
 if (!Array.isArray(skillsRequired)||skillsRequired.length<1||
     !skillsRequired.every(s=>hasText(s,2,64))||
     !Array.isArray(candidate.verifiedSkills)||!skillsRequired.every(s=>candidate.verifiedSkills.includes(s)))
     return {ok:false,reason:"skills_baseline_unmet"};
 if (candidate.active!==true||candidate.eligible!==true||candidate.conflictDeclared!==false||
     conflictReviewed!==true||independentApproval!==true)
     return {ok:false,reason:"candidate_or_conflict_gate"};
 if (supervisor.active!==true||supervisor.verified!==true||supervisor.canSupervise!==true)
     return {ok:false,reason:"qualified_supervision_required"};
 if (!hasText(reason,12,500)) return {ok:false,reason:"audit_reason_required"};
 if (candidate.isMinor===true && input.educatorSupervisionApproved!==true)
     return {ok:false,reason:"minor_access_prohibited"};
 return {ok:true,reason:"ready_for_trusted_assignment_review"};
}

export function validateMilestoneTransition(input){
 if(!input||typeof input!=="object"||Array.isArray(input))
   return {ok:false,reason:"invalid_input"};
 const {from,to,actorRole,reviewEvidence,clientSignoff,reason,hasUnresolvedBlocker}=input;
 if(!DELIVERY_STATUSES.includes(from)||!DELIVERY_STATUSES.includes(to))
   return {ok:false,reason:"invalid_status"};
 const allowed={
  planned:["in_progress","blocked"],
  in_progress:["internal_review","blocked"],
  internal_review:["in_progress","client_review","blocked"],
  client_review:["in_progress","approved","blocked"],
  approved:[],
  blocked:["planned","in_progress"],
 };
 if(!allowed[from].includes(to)) return {ok:false,reason:"invalid_transition"};
 if(!hasText(reason,12,500)) return {ok:false,reason:"audit_reason_required"};
 if(hasUnresolvedBlocker===true&&to!=="blocked")
   return {ok:false,reason:"unresolved_blocker"};
 if(to==="internal_review"&&actorRole!=="contributor")
   return {ok:false,reason:"contributor_required"};
 if(to==="client_review"&&(actorRole!=="reviewer"||!hasText(reviewEvidence,12,500)))
   return {ok:false,reason:"independent_review_required"};
 if(to==="approved"&&(actorRole!=="lead"||clientSignoff!==true))
   return {ok:false,reason:"client_signoff_required"};
 if(to==="in_progress"&&!["lead","contributor"].includes(actorRole))
   return {ok:false,reason:"work_authority_required"};
 if(to==="blocked"&&!["lead","contributor","reviewer"].includes(actorRole))
   return {ok:false,reason:"work_authority_required"};
 if(to==="planned"&&actorRole!=="lead")
   return {ok:false,reason:"lead_required"};
 return {ok:true,reason:"ready_for_trusted_milestone_review"};
}
