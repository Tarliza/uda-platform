import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";
import {WORKS_UUID} from "@/lib/works/private-artifacts";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const deny=(status:number)=>NextResponse.json({error:"Artifact rights approval unavailable."},{status,headers});
export async function POST(request:NextRequest){
 if(process.env.WORKS_PRIVATE_RIGHTS_APPROVAL_ENABLED!=="true"||
    process.env.WORKS_PRIVATE_STORAGE_DB_READY!=="true"||
    process.env.WORKS_W4_PROJECTS_ENABLED!=="true")return deny(503);
 const trustedOrigin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!trustedOrigin||request.headers.get("origin")!==trustedOrigin)return deny(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return deny(415);
 let raw:unknown;
 try{raw=await readBoundedJSON(request,1200);}catch{return deny(400);}
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return deny(400);
 const p=raw as Record<string,unknown>;
 if(Object.keys(p).some(k=>!["artifactId","reason","shareWithClient"].includes(k))||
 typeof p.artifactId!=="string"||!WORKS_UUID.test(p.artifactId)||
 typeof p.reason!=="string"||p.reason.trim().length<12||
 p.reason.trim().length>500||
 typeof p.shareWithClient!=="boolean")return deny(400);
 try{
  const client=await createSupabaseServerClient();
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user)return deny(401);
  const {data:assurance,error:assuranceError}=
   await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if(assuranceError||assurance?.currentLevel!=="aal2")return deny(403);
  const {data:grant,error:grantError}=await client.from("works_staff_grants")
   .select("role").eq("user_id",user.id).eq("active",true)
   .eq("role","lead").limit(1).maybeSingle();
  if(grantError||!grant)return deny(403);
  // DB rechecks the lead's exact project membership, a trusted independent
  // scanner verdict and the underlying DB-side release switch.
  const {data,error}=await client.rpc("works_approve_artifact_rights",{
   p_artifact:p.artifactId,p_reason:p.reason.trim(),
   p_client_share:p.shareWithClient
  });
  if(error)return deny(503);
  if(data!=="approved")return deny(409);
  return NextResponse.json({status:"rights_approved"},{status:200,headers});
 }catch{return deny(503);}
}
