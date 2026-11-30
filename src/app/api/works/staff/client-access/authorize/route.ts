import {type NextRequest} from "next/server";
import {applyStaffAction,worksClientUUID,worksClientReason} from "@/lib/works/client-approval-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return applyStaffAction(request,{
  role:"lead",functionName:"works_authorize_client_link",
  keys:["enquiryId","clientId","reason"],success:"authorized",
  valid:p=>worksClientUUID(p.enquiryId)&&worksClientUUID(p.clientId)&&
   
   worksClientReason(p.reason),
  args:p=>({p_enquiry:p.enquiryId,p_client:p.clientId,p_reason:(p.reason as string).trim()})
 });
}
