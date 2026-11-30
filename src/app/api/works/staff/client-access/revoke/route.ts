import {type NextRequest} from "next/server";
import {applyStaffAction,worksClientUUID,worksClientReason} from "@/lib/works/client-approval-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return applyStaffAction(request,{
  role:"intake",functionName:"works_revoke_client_link",
  keys:["enquiryId","reason"],success:"revoked",
  valid:p=>worksClientUUID(p.enquiryId)&&
   
   worksClientReason(p.reason),
  args:p=>({p_enquiry:p.enquiryId,p_reason:(p.reason as string).trim()})
 });
}
