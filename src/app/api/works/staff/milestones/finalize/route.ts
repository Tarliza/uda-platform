import {type NextRequest} from "next/server";
import {completionAction,completionUUID,completionReason,completionStatement}
 from "@/lib/works/completion-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return completionAction(request,{
  role:"lead",fields:["projectId","milestoneId","reason"],
  rpc:"works_finalize_signed_milestone",expected:"approved",
  validate:p=>typeof p.projectId==="string"&&completionUUID.test(p.projectId)&&typeof p.milestoneId==="string"&&completionUUID.test(p.milestoneId)&&completionReason(p.reason),
  args:p=>({p_milestone:p.milestoneId,p_reason:p.reason.trim()})
 });
}
