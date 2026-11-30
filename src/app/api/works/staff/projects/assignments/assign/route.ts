import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const deny=(status:number)=>NextResponse.json({error:"Project assignment not available."},{status,headers});
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function POST(request:NextRequest){
 if(process.env.WORKS_W4_ASSIGNMENTS_ENABLED!=="true"||
    process.env.WORKS_W4_DB_READY!=="true"||
    process.env.WORKS_W4_PROJECTS_ENABLED!=="true"||
    process.env.WORKS_STAFF_QUEUE_ENABLED!=="true")return deny(503);
 const origin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!origin||request.headers.get("origin")!==origin)return deny(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return deny(415);
 let raw:unknown;
 try{raw=await readBoundedJSON(request,1500);}catch{return deny(400);}
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return deny(400);
 const p=raw as Record<string,unknown>;
 const fields=["projectId","candidateId","supervisorId","reason","requiredSkills"];
 if(Object.keys(p).some(k=>!fields.includes(k))||fields.some(k=>!(k in p))||
   typeof p.projectId!=="string"||!uuid.test(p.projectId)||
   typeof p.candidateId!=="string"||!uuid.test(p.candidateId)||
   typeof p.supervisorId!=="string"||!uuid.test(p.supervisorId)||
   typeof p.reason!=="string"||p.reason.trim().length<12||p.reason.trim().length>500
   || !Array.isArray(p.requiredSkills)||p.requiredSkills.length<1||
   p.requiredSkills.length>15||!p.requiredSkills.every(s=>typeof s==="string"&&
     s.length>=2&&s.length<=64&&/^[a-zA-Z0-9_-]+$/.test(s)))return deny(400);
 try{
  const client=await createSupabaseServerClient();
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user)return deny(401);
  const {data:grant,error:grantError}=await client.from("works_staff_grants")
   .select("role").eq("user_id",user.id).eq("active",true)
   .eq("role","lead").limit(1).maybeSingle();
  if(grantError||!grant)return deny(403);
  const {data:projectAccess,error:projectError}=await client.from("works_project_access")
   .select("project_role").eq("project_id",p.projectId).eq("user_id",user.id)
   .eq("active",true).limit(1).maybeSingle();
  if(projectError||projectAccess?.project_role!=="lead")return deny(403);
  const {data,error}=await client.rpc("works_assign_supervised_contributor",{
    p_project:p.projectId,p_candidate:p.candidateId,
    p_supervisor:p.supervisorId,p_reason:p.reason.trim()
    ,p_required_skills:p.requiredSkills
  });
  if(error)return deny(503);
  if(data!=="assigned")return deny(409);
  return NextResponse.json({status:"assigned"},{status:200,headers});
 }catch{return deny(503);}
}
