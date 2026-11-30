import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";

type StaffRole="intake"|"lead"|"reviewer";
type Result={status:number;body:{error:string}|{status:string}};
const headers={"Cache-Control":"private, no-store, max-age=0"};
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const worksClientUUID=(s:unknown):s is string=>typeof s==="string"&&uuid.test(s);
export const worksClientReason=(s:unknown):s is string=>
 typeof s==="string"&&s.trim().length>=12&&s.trim().length<=500;
export function blocked(status:number){
 return NextResponse.json({error:"Works client approval is unavailable."},{status,headers});
}
export function accepted(status:string){
 return NextResponse.json({status},{status:200,headers});
}
/** Server-only Auth and role check; database also rechecks each privilege
 * inside its SECURITY DEFINER function. No service-role credentials. */
export async function applyStaffAction(request:NextRequest,opts:{
 role:StaffRole; functionName:string;
 keys:string[];
 success:string;
 args:(v:Record<string,unknown>)=>Record<string,unknown>;
 valid:(v:Record<string,unknown>)=>boolean;
}){
 if(process.env.WORKS_CLIENT_APPROVALS_ENABLED!=="true"||
    process.env.WORKS_CLIENT_IDENTITY_DB_READY!=="true"||
    process.env.WORKS_W3_DB_READY!=="true"||
    process.env.WORKS_STAFF_QUEUE_ENABLED!=="true")return blocked(503);
 if(!process.env.WORKS_STAFF_TRUSTED_ORIGIN||
   request.headers.get("origin")!==process.env.WORKS_STAFF_TRUSTED_ORIGIN)return blocked(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return blocked(415);
 let raw:unknown;
 try{raw=await readBoundedJSON(request,1800);}catch{return blocked(400);}
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return blocked(400);
 const item=raw as Record<string,unknown>;
 if(Object.keys(item).some(k=>!opts.keys.includes(k))||
   opts.keys.some(k=>!(k in item))||!opts.valid(item))return blocked(400);
 try{
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)return blocked(401);
  const {data:assurance,error:mfaError}=
   await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if(mfaError||assurance?.currentLevel!=="aal2")return blocked(403);
  const {data:grant,error:grantError}=await supabase.from("works_staff_grants")
   .select("role").eq("user_id",user.id).eq("active",true)
   .eq("role",opts.role).limit(1).maybeSingle();
  if(grantError||!grant)return blocked(403);
  const {data,error}=await supabase.rpc(opts.functionName,opts.args(item));
  if(error)return blocked(503);
  if(data!==opts.success)return blocked(409);
  return accepted(opts.success);
 }catch{return blocked(503);}
}
