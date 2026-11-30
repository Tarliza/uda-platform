import type {Metadata} from "next";
import {notFound,redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import ClientCompletionActions from "./client-completion-actions";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"UDA Works private client delivery view",
 robots:{index:false,follow:false}};
/** This is a restricted, read-only shell. W4 SQL explicitly disallows
 * activating client grants until a verified invitation flow exists.
 */
export default async function ClientProjects(){
 if(process.env.WORKS_W4_CLIENT_PORTAL_ENABLED!=="true"||
    process.env.WORKS_CLIENT_IDENTITY_DB_READY!=="true"||
    process.env.WORKS_W4_DB_READY!=="true")notFound();
 let supabase:Awaited<ReturnType<typeof createSupabaseServerClient>>;
 try{supabase=await createSupabaseServerClient();}catch{notFound();}
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/sign-in");
 const {data:access,error:accessError}=await supabase.from("works_project_access")
  .select("project_id").eq("user_id",user.id).eq("project_role","client")
  .eq("active",true).limit(10);
 if(accessError||!access?.length)notFound();
 const projectIds=access.map(a=>a.project_id);
 const {data:projects,error:projectError}=await supabase.from("works_projects")
  .select("id,code,title,stage")
  .in("id",projectIds).limit(10);
 if(projectError)notFound();
 const {data:milestones,error:milestoneError}=await supabase.from("works_project_milestones")
  .select("id,project_id,ordinal,title,acceptance_criteria,status,due_on")
  .in("project_id",projectIds).order("ordinal",{ascending:true}).limit(100);
 if(milestoneError)notFound();
 const filesEnabled=process.env.WORKS_PRIVATE_DOWNLOADS_ENABLED==="true"&&
  process.env.WORKS_PRIVATE_STORAGE_DB_READY==="true";
 const filesByProject:Record<string,Array<{artifact_id:string;title:string;kind:string}>>={};
 if(filesEnabled){
  for(const projectId of projectIds){
   const {data,error}=await supabase.rpc("works_list_client_artifacts",{
    p_project:projectId
   });
   if(error)notFound();
   filesByProject[projectId]=Array.isArray(data)?data:[];
  }
 }
 const completionEnabled=process.env.WORKS_CLIENT_HANDOVER_ENABLED==="true"&&
  process.env.WORKS_COMPLETION_DB_READY==="true"&&filesEnabled;
 const handoverByProject:Record<string,string|null>={};
 if(completionEnabled){
  for(const projectId of projectIds){
   const {data,error}=await supabase.rpc("works_read_client_handover",{p_project:projectId});
   if(error)notFound();
   const result=Array.isArray(data)?data[0]:data;
   handoverByProject[projectId]=result?.handover_status??null;
  }
 }
 return <main className="container content">
  <div className="eyebrow">UDA Works · Private client overview</div>
  <h1>Your project updates</h1>
  <p>Read-only progress information. Clients cannot see other projects or team access records.</p>
  {projects?.map(p=><section key={p.id} aria-label={String(p.title)}>
   <h2>{String(p.title)}</h2>
   <p>Reference {String(p.code)} · Status {String(p.stage)}</p>
   <ol>{milestones?.filter(m=>m.project_id===p.id).map(m=><li key={m.id}>
    <strong>{String(m.title)}</strong> — {String(m.status)}
    <p>{String(m.acceptance_criteria)}</p>
   </li>)}</ol>
   {filesEnabled&&<section aria-label="Approved client files">
    <h3>Files shared with your project</h3>
    {filesByProject[p.id]?.length?<ul>{filesByProject[p.id].map(a=><li key={a.artifact_id}>
     <a href={`/api/works/projects/files/${a.artifact_id}?projectId=${p.id}`}>
      {String(a.title)}</a> — {String(a.kind)}
    </li>)}</ul>:<p>No files have been approved for client sharing.</p>}
   </section>}
   {completionEnabled&&<ClientCompletionActions projectId={p.id}
    milestones={(milestones??[]).filter(m=>m.project_id===p.id)
      .map(m=>({id:m.id,status:m.status,title:m.title}))}
    files={filesByProject[p.id]??[]}
    handoverStatus={handoverByProject[p.id]??null}/>}
  </section>)}
  <p className="note">Private file links appear only after independent malware scanning, lead approval and current client identity verification. Payments and messaging remain disabled pending release.</p>
 </main>;
}
