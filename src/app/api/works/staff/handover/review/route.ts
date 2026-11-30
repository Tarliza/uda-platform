import {type NextRequest} from "next/server";
import {completionAction,completionUUID,completionReason,completionStatement}
 from "@/lib/works/completion-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return completionAction(request,{
  role:"reviewer",fields:["projectId","reason"],
  rpc:"works_review_verified_handover",expected:"client_review",
  validate:p=>typeof p.projectId==="string"&&completionUUID.test(p.projectId)&&completionReason(p.reason),
  args:p=>({p_project:p.projectId,p_reason:p.reason.trim()})
 });
}
