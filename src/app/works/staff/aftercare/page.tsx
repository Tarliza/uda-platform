import type {Metadata} from "next";
import {notFound,redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"UDA Works restricted aftercare",
 robots:{index:false,follow:false}};
/** Read-only. No public support channel or client portal is enabled. */
export default async function WorksAftercare(){
 if(process.env.WORKS_W5_AFTERCARE_ENABLED!=="true"||
    process.env.WORKS_W5_DB_READY!=="true"||
    process.env.WORKS_W4_PROJECTS_ENABLED!=="true")notFound();
 let supabase:Awaited<ReturnType<typeof createSupabaseServerClient>>;
 try{supabase=await createSupabaseServerClient();}catch{notFound();}
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/sign-in");
 const {data:staff,error:staffError}=await supabase.from("works_staff_grants")
  .select("role").eq("user_id",user.id).eq("active",true)
  .in("role",["lead","reviewer"]).limit(1).maybeSingle();
 if(staffError||!staff)notFound();
 const {data:tickets,error:ticketError}=await supabase.from("works_support_tickets")
  .select("id,project_id,category,priority,summary,description,status,created_at")
  .order("created_at",{ascending:false}).limit(25);
 if(ticketError)notFound();
 const {data:handovers,error:handoverError}=await supabase.from("works_handover_records")
  .select("id,project_id,status,qa_reference,ownership_documented,access_transferred,backup_verified,support_acknowledged")
  .order("created_at",{ascending:false}).limit(25);
 if(handoverError)notFound();
 return <main className="container content">
  <div className="eyebrow">UDA Works · Private aftercare</div>
  <h1>Support and handover review</h1>
  <p>Only records visible through your active project membership appear here.
   Client uploads, payments and live support requests remain disabled.</p>
  <h2>Support tickets</h2>
  {tickets?.length?<ul>{tickets.map(t=><li key={t.id}>
   <strong>{String(t.summary)}</strong> · {String(t.status)}
   <p>{String(t.category)} / {String(t.priority)}</p>
   <p>{String(t.description)}</p>
  </li>)}</ul>:<p>No authorized support records.</p>}
  <h2>Handover checklist</h2>
  {handovers?.length?<ul>{handovers.map(h=><li key={h.id}>
   <strong>Handover status: {String(h.status)}</strong>
   <p>Ownership documented: {h.ownership_documented?"Yes":"Not yet"} ·
    Access transferred: {h.access_transferred?"Yes":"Not yet"} ·
    Backups verified: {h.backup_verified?"Yes":"Not yet"} ·
    Support acknowledged: {h.support_acknowledged?"Yes":"Not yet"}</p>
  </li>)}</ul>:<p>No authorized handover records.</p>}
  <p className="note">These are read-only development screens. They do not accept
   client sign-off, resolve incidents or issue service commitments.</p>
 </main>;
}
