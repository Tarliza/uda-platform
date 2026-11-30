import type {Metadata} from "next";
import {notFound,redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";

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
  </section>)}
  <p className="note">Project sign-off, payments, uploads and messaging are disabled pending independent security and client identity review.</p>
 </main>;
}
