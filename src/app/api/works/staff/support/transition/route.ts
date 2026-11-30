import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reject=(status:number)=>NextResponse.json(
 {error:"Support operations unavailable."},{status,headers});
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const stages=new Set(["new","triaged","in_progress","waiting_for_client","resolved","closed"]);

export async function POST(request:NextRequest){
 if(process.env.WORKS_W5_SUPPORT_TRIAGE_ENABLED!=="true"||
    process.env.WORKS_W5_DB_READY!=="true"||
    process.env.WORKS_W4_PROJECTS_ENABLED!=="true"||
    process.env.WORKS_STAFF_QUEUE_ENABLED!=="true")return reject(503);
 const origin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!origin||request.headers.get("origin")!==origin)return reject(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return reject(415);
 let raw:unknown;
 try{raw=await readBoundedJSON(request,1600);}catch{return reject(400);}
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return reject(400);
 const p=raw as Record<string,unknown>;
 if(Object.keys(p).some(k=>!["ticketId","expectedStatus","nextStatus","reason","resolution"].includes(k))||
   typeof p.ticketId!=="string"||!uuid.test(p.ticketId)||
   typeof p.expectedStatus!=="string"||!stages.has(p.expectedStatus)||
   typeof p.nextStatus!=="string"||!stages.has(p.nextStatus)||
   typeof p.reason!=="string"||p.reason.trim().length<12||p.reason.trim().length>400||
   (p.resolution!==undefined&&
     (typeof p.resolution!=="string"||p.resolution.trim().length>500)))return reject(400);
 try{
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)return reject(401);
  const {data:grant,error:grantError}=await supabase.from("works_staff_grants")
   .select("role").eq("user_id",user.id).eq("active",true)
   .eq("role","lead").limit(1).maybeSingle();
  if(grantError||!grant)return reject(403);
  // The database independently verifies current project lead membership,
  // ticket status and resolution evidence within a single locked transaction.
  const {data,error}=await supabase.rpc("works_transition_support_ticket",{
   p_ticket:p.ticketId,p_expected_status:p.expectedStatus,
   p_next_status:p.nextStatus,p_reason:p.reason.trim(),
   p_resolution:typeof p.resolution==="string"?p.resolution.trim():null
  });
  if(error)return reject(503);
  if(data!=="updated")return reject(409);
  return NextResponse.json({status:p.nextStatus},{status:200,headers});
 }catch{return reject(503);}
}
