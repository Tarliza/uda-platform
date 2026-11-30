import "server-only";
import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";

export const completionUUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const completionReason=(v:unknown):v is string=>
 typeof v==="string"&&v.trim().length>=12&&v.trim().length<=500;
export const completionStatement=(v:unknown):v is string=>
 typeof v==="string"&&v.trim().length>=24&&v.trim().length<=500;
const headers={"Cache-Control":"private, no-store, max-age=0"};
const deny=(status:number)=>NextResponse.json(
 {error:"Project completion is not available."},{status,headers});
type Role="lead"|"reviewer"|"client";
export async function completionAction(request:NextRequest,options:{
 role:Role;
 fields:string[];
 validate:(p:Record<string,unknown>)=>boolean;
 rpc:string;
 args:(p:Record<string,unknown>)=>Record<string,unknown>;
 expected:string;
}){
 if(process.env.WORKS_CLIENT_HANDOVER_ENABLED!=="true"||
   process.env.WORKS_COMPLETION_DB_READY!=="true"||
   process.env.WORKS_W4_DB_READY!=="true"||
   process.env.WORKS_W5_DB_READY!=="true")return deny(503);
 const origin=options.role==="client"?process.env.WORKS_CLIENT_TRUSTED_ORIGIN:
  process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!origin||request.headers.get("origin")!==origin)return deny(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))
  return deny(415);
 let raw:unknown;
 try{raw=await readBoundedJSON(request,1800);}catch{return deny(400);}
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return deny(400);
 const p=raw as Record<string,unknown>;
 if(Object.keys(p).some(k=>!options.fields.includes(k))||
   options.fields.some(k=>!(k in p))||!options.validate(p))return deny(400);
 try{
  const client=await createSupabaseServerClient();
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user||!user.email_confirmed_at)return deny(401);
  if(options.role!=="client"){
   const {data:aal,error:aalError}=
    await client.auth.mfa.getAuthenticatorAssuranceLevel();
   if(aalError||aal?.currentLevel!=="aal2")return deny(403);
   const {data:grant,error:grantError}=await client.from("works_staff_grants")
    .select("role").eq("user_id",user.id).eq("active",true)
    .eq("role",options.role).limit(1).maybeSingle();
   if(grantError||!grant)return deny(403);
  }
  const projectId=p.projectId;
  if(typeof projectId!=="string"||!completionUUID.test(projectId))return deny(400);
  const {data:membership,error:membershipError}=await client.from("works_project_access")
   .select("project_role").eq("project_id",projectId)
   .eq("user_id",user.id).eq("active",true).limit(1).maybeSingle();
  if(membershipError||membership?.project_role!==options.role)return deny(403);
  const {data,error}=await client.rpc(options.rpc,options.args(p));
  if(error)return deny(503);
  if(data!==options.expected)return deny(409);
  return NextResponse.json({status:options.expected},{status:200,headers});
 }catch{return deny(503);}
}
