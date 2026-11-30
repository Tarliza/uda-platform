import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const deny=(status:number)=>NextResponse.json(
 {error:"W5 support intake is not available."},{status,headers});
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** This endpoint does NOT enable the public client portal.
 * It requires a verified, existing, active project member and independent
 * development gates. The database checks membership and records an audit event.
 */
export async function POST(request:NextRequest){
 if(process.env.WORKS_W5_SUPPORT_WRITES_ENABLED!=="true"||
    process.env.WORKS_W5_DB_READY!=="true"||
    process.env.WORKS_W4_PROJECTS_ENABLED!=="true")return deny(503);
 const trustedOrigin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!trustedOrigin||request.headers.get("origin")!==trustedOrigin)return deny(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return deny(415);
 let input:unknown;
 try{input=await readBoundedJSON(request,3500);}catch{return deny(400);}
 if(!input||typeof input!=="object"||Array.isArray(input))return deny(400);
 const item=input as Record<string,unknown>;
 if(Object.keys(item).some(k=>!["projectId","idempotencyKey","category","priority","summary","description"].includes(k))||
  typeof item.projectId!=="string"||!uuid.test(item.projectId)||
  typeof item.idempotencyKey!=="string"||!uuid.test(item.idempotencyKey)||
  !["bug","maintenance","incident","question"].includes(String(item.category))||
  !["normal","urgent"].includes(String(item.priority))||
  typeof item.summary!=="string"||item.summary.trim().length<8||item.summary.trim().length>160||
  typeof item.description!=="string"||item.description.trim().length<20||
   item.description.trim().length>2000)return deny(400);
 try{
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)return deny(401);
  const {data:grant,error:grantError}=await supabase.from("works_project_access")
   .select("project_role").eq("project_id",item.projectId).eq("user_id",user.id)
   .eq("active",true).limit(1).maybeSingle();
  if(grantError||!grant||!["lead","contributor","reviewer"].includes(grant.project_role))
   return deny(403);
  const {data,error}=await supabase.rpc("works_create_support_ticket",{
   p_project:item.projectId,p_request_key:item.idempotencyKey,
   p_category:item.category,p_priority:item.priority,
   p_summary:item.summary.trim(),p_description:item.description.trim(),
  });
  if(error)return deny(503);
  const result=Array.isArray(data)?data[0]:data;
  if(!result||!["created","existing"].includes(result.outcome)||
   typeof result.ticket_id!=="string")return deny(409);
  return NextResponse.json({reference:result.ticket_id,status:"received"},
   {status:result.outcome==="created"?201:200,headers});
 }catch{return deny(503);}
}
