import "server-only";
import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";

export const financeUUID=/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
export const financeReason=(s:unknown):s is string=>
 typeof s==="string"&&s.trim().length>=12&&s.trim().length<=500;
const headers={"Cache-Control":"private, no-store, max-age=0"};
export const financeBlocked=(status:number)=>NextResponse.json(
 {error:"Financial operations are not available."},{status,headers});
export const financeSuccess=(status:string,extra?:Record<string,unknown>)=>
 NextResponse.json({status,...extra},{status:200,headers});

export async function financeStaffAction(request:NextRequest,opts:{
 role:"lead"|"reviewer";
 keys:string[];
 valid:(body:Record<string,unknown>)=>boolean;
 rpc:string;
 args:(body:Record<string,unknown>)=>Record<string,unknown>;
 success:string;
 resultIsTable?:boolean;
}){
 if(process.env.WORKS_CONTROLLED_FINANCE_ENABLED!=="true"||
    process.env.WORKS_FINANCE_DB_READY!=="true"||
    process.env.WORKS_W5_DB_READY!=="true"||
    process.env.WORKS_W4_PROJECTS_ENABLED!=="true")return financeBlocked(503);
 const origin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!origin||request.headers.get("origin")!==origin)return financeBlocked(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))
  return financeBlocked(415);
 let raw:unknown;
 try{raw=await readBoundedJSON(request,2500);}catch{return financeBlocked(400);}
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return financeBlocked(400);
 const p=raw as Record<string,unknown>;
 if(Object.keys(p).some(k=>!opts.keys.includes(k))||
    opts.keys.some(k=>!(k in p))||!opts.valid(p))return financeBlocked(400);
 try{
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)return financeBlocked(401);
  const {data:assurance,error:assuranceError}=
   await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if(assuranceError||assurance?.currentLevel!=="aal2")
   return financeBlocked(403);
  const {data:grant,error:grantError}=await supabase.from("works_staff_grants")
   .select("role").eq("user_id",user.id).eq("active",true)
   .eq("role",opts.role).limit(1).maybeSingle();
  if(grantError||!grant)return financeBlocked(403);
  // Every RPC independently rechecks project role, accepted source proposal,
  // amount/terms exactness, release controls and current MFA session.
  const {data,error}=await supabase.rpc(opts.rpc,opts.args(p));
  if(error)return financeBlocked(503);
  if(opts.resultIsTable){
   const result=Array.isArray(data)?data[0]:data;
   if(!result||result.outcome!==opts.success||typeof result.invoice_id!=="string")
    return financeBlocked(409);
   return financeSuccess(opts.success,{invoiceId:result.invoice_id});
  }
  if(data!==opts.success)return financeBlocked(409);
  return financeSuccess(opts.success);
 }catch{return financeBlocked(503);}
}
