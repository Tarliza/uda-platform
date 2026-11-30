import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reject=(status:number)=>NextResponse.json(
 {error:"Verified client project access unavailable."},{status,headers});
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export async function POST(request:NextRequest){
 if(process.env.WORKS_W4_CLIENT_GRANTS_ENABLED!=="true"||
   process.env.WORKS_CLIENT_IDENTITY_DB_READY!=="true"||
   process.env.WORKS_W4_DB_READY!=="true"||
   process.env.WORKS_STAFF_QUEUE_ENABLED!=="true")return reject(503);
 const origin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!origin||request.headers.get("origin")!==origin)return reject(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return reject(415);
 let raw:unknown;
 try{raw=await readBoundedJSON(request,800);}catch{return reject(400);}
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return reject(400);
 const p=raw as Record<string,unknown>;
 if(Object.keys(p).some(k=>!["projectId","reason"].includes(k))||
  typeof p.projectId!=="string"||!uuid.test(p.projectId)||
  typeof p.reason!=="string"||p.reason.trim().length<12||
  p.reason.trim().length>500)return reject(400);
 try{
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)return reject(401);
  const {data:assurance,error:assuranceError}=
   await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if(assuranceError||assurance?.currentLevel!=="aal2")return reject(403);
  const {data:staff,error:staffError}=await supabase.from("works_staff_grants")
   .select("role").eq("user_id",user.id).eq("role","lead")
   .eq("active",true).limit(1).maybeSingle();
  if(staffError||!staff)return reject(403);
  const {data:membership,error:membershipError}=await supabase.from("works_project_access")
   .select("project_role").eq("project_id",p.projectId).eq("user_id",user.id)
   .eq("active",true).eq("project_role","lead").limit(1).maybeSingle();
  if(membershipError||!membership)return reject(403);
  const {data,error}=await supabase.rpc("works_grant_verified_client_project",{
   p_project:p.projectId,p_reason:p.reason.trim()
  });
  if(error)return reject(503);
  if(data!=="granted")return reject(409);
  return NextResponse.json({status:"granted"},{status:200,headers});
 }catch{return reject(503);}
}
