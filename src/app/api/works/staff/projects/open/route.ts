import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reject=(status:number)=>NextResponse.json({error:"Delivery activation is not available."},{status,headers});
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/**
 * Disabled by default. Opening delivery requires a verified accepted proposal,
 * current active lead grant and atomically logged project creation.
 * Does not grant access to contributors, client accounts or payments.
 */
export async function POST(request:NextRequest){
 if(process.env.WORKS_W4_PROJECTS_ENABLED!=="true"||
    process.env.WORKS_W4_WRITES_ENABLED!=="true"||
    process.env.WORKS_W4_DB_READY!=="true"||
    process.env.WORKS_STAFF_QUEUE_ENABLED!=="true")return reject(503);
 const origin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!origin||request.headers.get("origin")!==origin)return reject(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return reject(415);
 let payload:unknown;
 try{payload=await readBoundedJSON(request,1200);}catch{return reject(400);}
 if(!payload||typeof payload!=="object"||Array.isArray(payload))return reject(400);
 const item=payload as Record<string,unknown>;
 if(Object.keys(item).some(k=>!["proposalId","projectCode","reason"].includes(k))||
    typeof item.proposalId!=="string"||!uuid.test(item.proposalId)||
    typeof item.projectCode!=="string"||!/^[A-Z0-9-]{5,40}$/.test(item.projectCode)||
    typeof item.reason!=="string"||item.reason.trim().length<12||
    item.reason.trim().length>500)return reject(400);
 try{
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)return reject(401);
  const {data:grant,error:grantError}=await supabase.from("works_staff_grants")
   .select("role").eq("user_id",user.id).eq("active",true)
   .eq("role","lead").limit(1).maybeSingle();
  if(grantError||!grant)return reject(403);
  const {data,error}=await supabase.rpc("works_open_delivery_project",{
   p_proposal:item.proposalId,p_code:item.projectCode,
   p_reason:item.reason.trim(),
  });
  if(error)return reject(503);
  const result=Array.isArray(data)?data[0]:data;
  if(result?.outcome!=="opened"||typeof result.project_id!=="string")
   return reject(409);
  return NextResponse.json({id:result.project_id,status:"planning"},
   {status:201,headers});
 }catch{return reject(503);}
}
