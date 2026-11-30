import {type NextRequest} from "next/server";
import {applyStaffAction,worksClientUUID,worksClientReason} from "@/lib/works/client-approval-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return applyStaffAction(request,{
  role:"intake",functionName:"works_verify_client_identity",
  keys:["enquiryId","clientId","reason"],success:"verified_pending_lead",
  valid:p=>worksClientUUID(p.enquiryId)&&worksClientUUID(p.clientId)&&
   
   worksClientReason(p.reason),
  args:p=>({p_enquiry:p.enquiryId,p_client:p.clientId,p_reason:p.reason.trim()})
 });
}
