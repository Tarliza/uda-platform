import type {Metadata} from "next";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import PrivateProjectUpload from "./private-project-upload";
import StaffCompletionActions from "./completion-actions";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"UDA Works private project milestones",
 robots:{index:false,follow:false}};
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export default async function StaffProjectDetails({params}:{
 params:Promise<{id:string}>
}){
 if(process.env.WORKS_W4_PROJECTS_ENABLED!=="true"||
    process.env.WORKS_W4_DB_READY!=="true"||
    process.env.WORKS_STAFF_QUEUE_ENABLED!=="true")notFound();
 const {id}=await params;
 if(!uuid.test(id))notFound();
 let client:Awaited<ReturnType<typeof createSupabaseServerClient>>;
 try{client=await createSupabaseServerClient();}catch{notFound();}
 const {data:{user},error:authError}=await client.auth.getUser();
 if(authError||!user)redirect("/sign-in");
 const {data:staff,error:staffError}=await client.from("works_staff_grants")
  .select("role").eq("user_id",user.id).eq("active",true)
  .in("role",["lead","reviewer"]).limit(1).maybeSingle();
 if(staffError||!staff)notFound();
 const {data:member,error:memberError}=await client.from("works_project_access")
  .select("project_id,project_role").eq("user_id",user.id)
  .eq("project_id",id).eq("active",true).limit(1).maybeSingle();
 if(memberError||!member||!["lead","reviewer"].includes(member.project_role))notFound();
 const {data:project,error:projectError}=await client.from("works_projects")
  .select("id,code,title,stage").eq("id",id).maybeSingle();
 if(projectError||!project)notFound();
 const {data:milestones,error:milestoneError}=await client.from("works_project_milestones")
  .select("id,ordinal,title,acceptance_criteria,status,due_on")
  .eq("project_id",id).order("ordinal",{ascending:true}).limit(100);
 if(milestoneError)notFound();
 const filesEnabled=process.env.WORKS_PRIVATE_DOWNLOADS_ENABLED==="true"&&
  process.env.WORKS_PRIVATE_STORAGE_DB_READY==="true";
 const {data:artifacts,error:artifactError}=filesEnabled?
  await client.from("works_project_artifacts")
   .select("id,title,kind").eq("project_id",id)
   .order("created_at",{ascending:false}).limit(25):
  {data:[],error:null};
 if(artifactError)notFound();
 const completionEnabled=process.env.WORKS_CLIENT_HANDOVER_ENABLED==="true"&&
  process.env.WORKS_COMPLETION_DB_READY==="true"&&filesEnabled;
 let handoverStatus:string|null=null;
 if(completionEnabled){
  const {data:handover,error:handoverError}=await client.from("works_handover_records")
   .select("status").eq("project_id",id).limit(1).maybeSingle();
  if(handoverError)notFound();
  handoverStatus=handover?.status??null;
 }
 return <main className="container content">
  <div className="eyebrow">UDA Works · Project delivery</div>
  <h1>{String(project.title)}</h1>
  <p>Reference {String(project.code)} · Stage {String(project.stage)}</p>
  <h2>Delivery milestones</h2>
  {milestones?.length?<ol>{milestones.map(m=><li key={m.id}>
   <strong>{String(m.title)}</strong>
   <p>Current status: {String(m.status)}</p>
   <p>Acceptance criteria: {String(m.acceptance_criteria)}</p>
   {m.due_on&&<p>Proposed due date: {String(m.due_on)}</p>}
  </li>)}</ol>:<p>No milestones assigned.</p>}
  {completionEnabled&&<StaffCompletionActions projectId={id} stage={project.stage}
    role={member.project_role}
    milestones={(milestones??[]).map(m=>({id:m.id,title:m.title,status:m.status}))}
    handoverStatus={handoverStatus}
    artifacts={(artifacts??[]).map(a=>({id:a.id,title:a.title,kind:a.kind}))}/>}
  {member.project_role==="lead"&&
   process.env.WORKS_PRIVATE_UPLOADS_ENABLED==="true"&&
   process.env.WORKS_PRIVATE_STORAGE_DB_READY==="true"&&
   <PrivateProjectUpload projectId={id}/>}
  {filesEnabled&&<section aria-label="Approved private project files">
   <h2>Approved private project files</h2>
   {artifacts?.length?<ul>{artifacts.map(a=><li key={a.id}>
    <a href={`/api/works/projects/files/${a.id}?projectId=${id}`}>
      {String(a.title)}</a> — {String(a.kind)}
   </li>)}</ul>:<p>No scanned and rights-approved files available.</p>}
  </section>}
  <p className="note">File access is individually authorized and rechecked at download.
   Unscanned uploads, public links, payments and messaging are not available.</p>
  <p><Link href="/works/staff/projects">Back to restricted project board</Link></p>
 </main>;
}
