import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {WORKS_BUCKET,WORKS_UUID,MAX_WORKS_FILE_BYTES,ALLOWED_WORKS_MIMES,
 boundedUploadBytes,matchesContentSignature,artifactPath} from "@/lib/works/private-artifacts";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const fail=(status:number)=>NextResponse.json(
 {error:"Private upload is not available."},{status,headers});
const kinds=new Set(["preview","qa","handover","source"]);
export async function POST(request:NextRequest){
 if(process.env.WORKS_PRIVATE_UPLOADS_ENABLED!=="true"||
   process.env.WORKS_PRIVATE_STORAGE_DB_READY!=="true"||
   process.env.WORKS_W4_PROJECTS_ENABLED!=="true")return fail(503);
 const trustedOrigin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!trustedOrigin||request.headers.get("origin")!==trustedOrigin)return fail(403);
 const projectId=request.headers.get("x-works-project-id");
 const kind=request.headers.get("x-works-file-kind");
 const encodedTitle=request.headers.get("x-works-file-title");
 let title:string|null=null;
 try{title=encodedTitle?decodeURIComponent(encodedTitle):null;}
 catch{return fail(400);}
 const mime=request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
 if(!projectId||!WORKS_UUID.test(projectId)||!kind||!kinds.has(kind)||
    !title||title.trim().length<5||title.trim().length>160||
    /[\r\n\u0000-\u001f]/.test(title)||
    !mime||!ALLOWED_WORKS_MIMES.has(mime))return fail(400);
 const sizeHeader=request.headers.get("content-length");
 if(sizeHeader&&(!/^\d+$/.test(sizeHeader)||Number(sizeHeader)>MAX_WORKS_FILE_BYTES))
   return fail(413);
 let client:Awaited<ReturnType<typeof createSupabaseServerClient>>;
 try{client=await createSupabaseServerClient();}catch{return fail(503);}
 const {data:{user},error:authError}=await client.auth.getUser();
 if(authError||!user)return fail(401);
 const {data:membership,error:membershipError}=await client.from("works_project_access")
  .select("project_role").eq("project_id",projectId).eq("user_id",user.id)
  .eq("active",true).limit(1).maybeSingle();
 if(membershipError||!membership||!["lead","contributor"].includes(membership.project_role))
   return fail(403);
 let bytes:Uint8Array;
 try{bytes=await boundedUploadBytes(request.body,MAX_WORKS_FILE_BYTES);}
 catch{return fail(413);}
 if(!matchesContentSignature(bytes,mime))return fail(415);
 const artifactId=crypto.randomUUID();
 const {data:reserved,error:reserveError}=await client.rpc("works_reserve_private_artifact",{
   p_artifact:artifactId,p_project:projectId,p_kind:kind,p_title:title.trim(),
   p_mime:mime,p_bytes:bytes.byteLength,
 });
 const reservation=Array.isArray(reserved)?reserved[0]:reserved;
 if(reserveError||reservation?.outcome!=="reserved"||
   reservation.artifact_id!==artifactId||
   reservation.storage_path!==artifactPath(projectId,artifactId))return fail(409);
 // User-scoped client, never a service-role key. Supabase Storage insert
 // policy independently checks that this exact pending reservation belongs
 // to the currently authorized authenticated project member.
 const {error:uploadError}=await client.storage.from(WORKS_BUCKET)
  .upload(artifactPath(projectId,artifactId),bytes,{
   upsert:false,cacheControl:"0",contentType:mime
  });
 if(uploadError)return fail(503);
 return NextResponse.json({
   id:artifactId,status:"quarantined_pending_independent_scan",
   note:"The file cannot be downloaded or shared until an independent scanner and project lead approve it."
 },{status:202,headers});
}
