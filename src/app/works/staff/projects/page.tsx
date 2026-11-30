import type {Metadata} from "next";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"UDA Works restricted delivery board",
 robots:{index:false,follow:false}};
export default async function ProjectBoard(){
 if(process.env.WORKS_W4_PROJECTS_ENABLED!=="true"||
    process.env.WORKS_W4_DB_READY!=="true"||
    process.env.WORKS_STAFF_QUEUE_ENABLED!=="true")notFound();
 let client:Awaited<ReturnType<typeof createSupabaseServerClient>>;
 try{client=await createSupabaseServerClient();}catch{notFound();}
 const {data:{user},error:authError}=await client.auth.getUser();
 if(authError||!user)redirect("/sign-in");
 const {data:grant,error:grantError}=await client.from("works_staff_grants")
   .select("role").eq("user_id",user.id).eq("active",true)
   .in("role",["lead","reviewer"]).limit(1).maybeSingle();
 if(grantError||!grant)notFound();
 // RLS enforces membership in addition to staff roles.
 const {data:projects,error}=await client.from("works_projects")
   .select("id,code,title,stage,created_at")
   .order("created_at",{ascending:false}).limit(25);
 if(error)notFound();
 return <main className="container content">
  <div className="eyebrow">UDA Works · Authorized delivery</div>
  <h1>Restricted project board</h1>
  <p>Projects visible only through current approved memberships and active staff authority.
    No contributor assignment, public sharing, billing, or milestone edits are available here.</p>
  {projects?.length?<ul>{projects.map(p=><li key={p.id}>
   <strong>{String(p.title)}</strong>
   <p>Reference {String(p.code)} · Stage {String(p.stage)}</p>
   <Link href={`/works/staff/projects/${p.id}`}>Review milestones</Link>
  </li>)}</ul>:<p>No authorized projects to display.</p>}
  <p className="note">Access is revocable. Client files, contact details and commercial data are not included in this board.</p>
 </main>;
}
