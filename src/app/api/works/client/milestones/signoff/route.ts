import {type NextRequest} from "next/server";
import {completionAction,completionUUID,completionReason,completionStatement}
 from "@/lib/works/completion-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return completionAction(request,{
  role:"client",fields:["projectId","milestoneId","artifactId","statement"],
  rpc:"works_client_signoff_milestone",expected:"signed_pending_lead",
  validate:p=>typeof p.projectId==="string"&&completionUUID.test(p.projectId)&&typeof p.milestoneId==="string"&&completionUUID.test(p.milestoneId)&&typeof p.artifactId==="string"&&completionUUID.test(p.artifactId)&&completionStatement(p.statement),
  args:p=>({p_milestone:p.milestoneId,p_artifact:p.artifactId,p_statement:p.statement.trim()})
 });
}
