import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reject=(status:number)=>NextResponse.json({error:"Milestone transition is not available."},{status,headers});
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const statuses=new Set(["planned","in_progress","internal_review","client_review","approved","blocked"]);

export async function POST(request:NextRequest){
 if(process.env.WORKS_W4_PROJECTS_ENABLED!=="true"||
    process.env.WORKS_W4_WRITES_ENABLED!=="true"||
    process.env.WORKS_W4_DB_READY!=="true")return reject(503);
 const origin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!origin||request.headers.get("origin")!==origin)return reject(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return reject(415);
 let body:unknown;
 try{body=await readBoundedJSON(request,1800);}catch{return reject(400);}
 if(!body||typeof body!=="object"||Array.isArray(body))return reject(400);
 const value=body as Record<string,unknown>;
 if(Object.keys(value).some(k=>!["milestoneId","expectedStatus","nextStatus","reason","reviewEvidence"].includes(k))||
   typeof value.milestoneId!=="string"||!uuid.test(value.milestoneId)||
   typeof value.expectedStatus!=="string"||!statuses.has(value.expectedStatus)||
   typeof value.nextStatus!=="string"||!statuses.has(value.nextStatus)||
   typeof value.reason!=="string"||value.reason.trim().length<12||value.reason.trim().length>400||
   (value.reviewEvidence!==undefined&&(typeof value.reviewEvidence!=="string"||
     value.reviewEvidence.trim().length>500)))return reject(400);
 try{
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)return reject(401);
  const {data:milestone,error:milestoneError}=await supabase.from("works_project_milestones")
   .select("project_id").eq("id",value.milestoneId).limit(1).maybeSingle();
  if(milestoneError||!milestone)return reject(404);
  const {data:access,error:accessError}=await supabase.from("works_project_access")
   .select("project_role").eq("project_id",milestone.project_id)
   .eq("user_id",user.id).eq("active",true).limit(1).maybeSingle();
  if(accessError||!access||access.project_role==="client")return reject(403);
  // DB repeats membership and current state checks inside an atomic transaction.
  const {data:result,error}=await supabase.rpc("works_advance_milestone",{
    p_id:value.milestoneId,p_expected_status:value.expectedStatus,
    p_next_status:value.nextStatus,p_reason:value.reason.trim(),
    p_review_evidence:typeof value.reviewEvidence==="string"?
      value.reviewEvidence.trim():null,
  });
  if(error)return reject(503);
  if(result!=="transition_recorded")return reject(409);
  return NextResponse.json({status:value.nextStatus},{status:200,headers});
 }catch{return reject(503);}
}
