import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reject=(status:number)=>NextResponse.json({error:"Quotation reviewed unavailable."},{status,headers});
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export async function POST(request:NextRequest){
 if(process.env.WORKS_W3_ISSUANCE_ENABLED!=="true"||
    process.env.WORKS_W3_DB_READY!=="true"||
    process.env.WORKS_STAFF_QUEUE_ENABLED!=="true")return reject(503);
 const origin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!origin||request.headers.get("origin")!==origin)return reject(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return reject(415);
 let raw:unknown;
 try{raw=await readBoundedJSON(request,1000);}catch{return reject(400);}
 if(!raw||Array.isArray(raw)||typeof raw!=="object")return reject(400);
 const body=raw as Record<string,unknown>;
 if(Object.keys(body).some(k=>!["proposalId","scopeDigest","reason"].includes(k))||
    typeof body.proposalId!=="string"||!uuid.test(body.proposalId)||
    typeof body.scopeDigest!=="string"||!/^[0-9a-f]{64}$/.test(body.scopeDigest)||
    typeof body.reason!=="string"||body.reason.trim().length<12||
    body.reason.trim().length>500)return reject(400);
 try{
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)return reject(401);
  const {data:grant,error:grantError}=await supabase.from("works_staff_grants")
   .select("role").eq("user_id",user.id).eq("active",true)
   .eq("role","reviewer").limit(1).maybeSingle();
  if(grantError||!grant)return reject(403);
  const {data,error}=await supabase.rpc("works_review_proposal_for_issue",{
   p_proposal:body.proposalId,p_expected_digest:body.scopeDigest,
   p_reason:body.reason.trim()
  });
  if(error)return reject(503);
  if(data!=="reviewed")return reject(409);
  return NextResponse.json({status:"reviewed"},{status:200,headers});
 }catch{return reject(503);}
}
