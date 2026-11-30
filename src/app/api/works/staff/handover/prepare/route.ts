import {type NextRequest} from "next/server";
import {completionAction,completionUUID,completionReason}
 from "@/lib/works/completion-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return completionAction(request,{
  role:"lead",fields:["projectId","artifactId","qaReference","reason"],
  rpc:"works_prepare_verified_handover",expected:"qa_ready",
  validate:p=>typeof p.projectId==="string"&&completionUUID.test(p.projectId)&&typeof p.artifactId==="string"&&completionUUID.test(p.artifactId)&&completionReason(p.reason)&&typeof p.qaReference==="string"&&(p.qaReference as string).trim().length>=12&&(p.qaReference as string).trim().length<=500,
  args:p=>({p_project:p.projectId,p_artifact:p.artifactId,p_qa_reference:(p.qaReference as string).trim(),p_reason:(p.reason as string).trim()})
 });
}
