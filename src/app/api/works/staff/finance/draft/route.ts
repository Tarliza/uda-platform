import {type NextRequest} from "next/server";
import {financeStaffAction,financeUUID,financeReason} from "@/lib/works/finance-server";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 return financeStaffAction(request,{
  role:"lead",keys:["projectId","reference","description","taxCents","dueOn","reason"],
  rpc:"works_create_controlled_invoice",success:"drafted",
  valid:p=>typeof p.projectId==="string"&&financeUUID.test(p.projectId)&&typeof p.reference==="string"&&/^[A-Z0-9-]{5,60}$/.test(p.reference)&&typeof p.description==="string"&&(p.description as string).trim().length>=20&&(p.description as string).trim().length<=1000&&Number.isSafeInteger(p.taxCents)&&Number(p.taxCents)>=0&&Number(p.taxCents)<=10000000000&&typeof p.dueOn==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(p.dueOn)&&financeReason(p.reason),
  args:p=>({p_project:p.projectId,p_reference:p.reference,p_description:(p.description as string).trim(),p_tax:p.taxCents,p_due:p.dueOn,p_reason:(p.reason as string).trim()}),
  resultIsTable:true
 });
}
