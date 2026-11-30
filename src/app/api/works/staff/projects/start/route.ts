import {type NextRequest} from "next/server";
import {completionAction,completionUUID,completionReason,completionStatement}
 from "@/lib/works/completion-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return completionAction(request,{
  role:"lead",fields:["projectId","reason"],
  rpc:"works_start_verified_delivery",expected:"started",
  validate:p=>typeof p.projectId==="string"&&completionUUID.test(p.projectId)&&completionReason(p.reason),
  args:p=>({p_project:p.projectId,p_reason:p.reason.trim()})
 });
}
