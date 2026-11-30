import type {Metadata} from "next";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";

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
  <p className="note">No live approvals, uploads, private messages or changes can be submitted from this review screen.</p>
  <p><Link href="/works/staff/projects">Back to restricted project board</Link></p>
 </main>;
}
