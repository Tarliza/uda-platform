import {type NextRequest} from "next/server";
import {financeStaffAction,financeUUID,financeReason} from "@/lib/works/finance-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return financeStaffAction(request,{
  role:"reviewer",keys:["invoiceId","reason"],
  rpc:"works_review_controlled_invoice",success:"reviewed",
  valid:p=>typeof p.invoiceId==="string"&&financeUUID.test(p.invoiceId)&&financeReason(p.reason),
  args:p=>({p_invoice:p.invoiceId,p_reason:(p.reason as string).trim()}),
  resultIsTable:false
 });
}
