import {type NextRequest} from "next/server";
import {applyStaffAction,worksClientUUID,worksClientReason} from "@/lib/works/client-approval-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return applyStaffAction(request,{
  role:"reviewer",functionName:"works_review_client_capacity",
  keys:["proposalId","scopeDigest","reason"],success:"reviewed",
  valid:p=>worksClientUUID(p.proposalId)&&
   typeof p.scopeDigest==="string"&&/^[a-f0-9]{64}$/.test(p.scopeDigest)&&
   worksClientReason(p.reason),
  args:p=>({p_proposal:p.proposalId,p_digest:p.scopeDigest,p_reason:(p.reason as string).trim()})
 });
}
