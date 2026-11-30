import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {WORKS_BUCKET,WORKS_UUID,artifactPath} from "@/lib/works/private-artifacts";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const deny=(status:number)=>NextResponse.json(
 {error:"Private file is not available."},{status,headers});
export async function GET(request:NextRequest,{params}:{
 params:Promise<{id:string}>
}){
 if(process.env.WORKS_PRIVATE_DOWNLOADS_ENABLED!=="true"||
    process.env.WORKS_PRIVATE_STORAGE_DB_READY!=="true"||
    process.env.WORKS_W4_PROJECTS_ENABLED!=="true")return deny(503);
 const {id}=await params;
 const projectId=request.nextUrl.searchParams.get("projectId");
 if(!WORKS_UUID.test(id)||!projectId||!WORKS_UUID.test(projectId))return deny(404);
 try{
  const client=await createSupabaseServerClient();
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user)return deny(401);
  // The staff metadata table is RLS-protected and only exposes clean
  // rights-approved artifacts. Clients use a separate, identity-rechecking
  // database function that also enforces explicit share approval.
  let approved=false;
  const {data:membership,error:membershipError}=await client.from("works_project_access")
   .select("project_role").eq("project_id",projectId).eq("user_id",user.id)
   .eq("active",true).limit(1).maybeSingle();
  if(membershipError||!membership)return deny(404);
  if(membership.project_role==="client"){
   const {data,error}=await client.rpc("works_list_client_artifacts",{
    p_project:projectId
   });
   if(error)return deny(404);
   approved=Array.isArray(data)&&data.some(a=>a.artifact_id===id);
  }else if(["lead","contributor","reviewer"].includes(membership.project_role)){
   const {data,error}=await client.from("works_project_artifacts")
    .select("id").eq("id",id).eq("project_id",projectId)
    .limit(1).maybeSingle();
   approved=!error&&!!data;
  }
  if(!approved)return deny(404);
  const {data:blob,error:downloadError}=await client.storage.from(WORKS_BUCKET)
    .download(artifactPath(projectId,id));
  if(downloadError||!blob)return deny(404);
  // Refuse an unexpected object larger than the approved 5MiB budget.
  if(blob.size>5*1024*1024)return deny(503);
  const payload=await blob.arrayBuffer();
  return new NextResponse(payload,{
   status:200,
   headers:{
    ...headers,
    "Content-Type":"application/octet-stream",
    "Content-Disposition":`attachment; filename="uda-works-artifact-${id}"`,
    "X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"default-src 'none'; sandbox"
   }
  });
 }catch{return deny(503);}
}
