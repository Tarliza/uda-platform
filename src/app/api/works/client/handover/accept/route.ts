import {type NextRequest} from "next/server";
import {completionAction,completionUUID,completionReason,completionStatement}
 from "@/lib/works/completion-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return completionAction(request,{
  role:"client",fields:["projectId","statement"],
  rpc:"works_client_accept_handover",expected:"accepted_pending_lead",
  validate:p=>typeof p.projectId==="string"&&completionUUID.test(p.projectId)&&completionStatement(p.statement),
  args:p=>({p_project:p.projectId,p_statement:p.statement.trim()})
 });
}
