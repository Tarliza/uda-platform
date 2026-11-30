import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const fail=(status:number)=>NextResponse.json({error:"Client acknowledgement unavailable."},{status,headers});
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(process.env.WORKS_CLIENT_ACCEPTANCE_ENABLED!=="true"||
   process.env.WORKS_CLIENT_QUOTES_ENABLED!=="true"||
   process.env.WORKS_CLIENT_IDENTITY_DB_READY!=="true"||
   process.env.WORKS_W3_DB_READY!=="true")return fail(503);
 const approvedTerms=process.env.WORKS_APPROVED_COMMERCIAL_TERMS_URL;
 const approvedVersion=process.env.WORKS_APPROVED_COMMERCIAL_TERMS_VERSION;
 if(!approvedTerms||!approvedVersion)return fail(503);
 try{if(new URL(approvedTerms).protocol!=="https:")return fail(503);}
 catch{return fail(503);}
 const origin=process.env.WORKS_CLIENT_TRUSTED_ORIGIN;
 if(!origin||request.headers.get("origin")!==origin)return fail(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return fail(415);
 const {id}=await params;
 if(!uuid.test(id))return fail(404);
 let raw:unknown;
 try{raw=await readBoundedJSON(request,700);}catch{return fail(400);}
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return fail(400);
 const item=raw as Record<string,unknown>;
 if(Object.keys(item).some(k=>!["scopeDigest","termsVersion","agreed"].includes(k))||
  item.agreed!==true||typeof item.scopeDigest!=="string"||
  !/^[a-f0-9]{64}$/.test(item.scopeDigest)||
  typeof item.termsVersion!=="string"||
  item.termsVersion.length<3||item.termsVersion.length>64)return fail(400);
 if(item.termsVersion!==approvedVersion)return fail(409);
 try{
  const client=await createSupabaseServerClient();
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user||!user.email_confirmed_at)return fail(401);
  // Never accept client-controlled user IDs, role, fee, or approval state.
  const {data,error}=await client.rpc("works_acknowledge_client_quote",{
   p_proposal:id,p_digest:item.scopeDigest,p_terms:item.termsVersion,
   p_statement:"I have reviewed and accept the exact version, quoted scope, price and terms displayed."
  });
  if(error)return fail(503);
  if(data!=="acknowledged_pending_approval")return fail(409);
  return NextResponse.json({status:"pending_independent_approval"},{status:202,headers});
 }catch{return fail(503);}
}
