import {NextResponse} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const fail=(status:number)=>NextResponse.json({error:"Quote not available."},{status,headers});
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 if(process.env.WORKS_CLIENT_QUOTES_ENABLED!=="true"||
    process.env.WORKS_CLIENT_IDENTITY_DB_READY!=="true"||
    process.env.WORKS_W3_DB_READY!=="true")return fail(503);
 const {id}=await params;
 if(!uuid.test(id))return fail(404);
 try{
  const client=await createSupabaseServerClient();
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user||!user.email_confirmed_at)return fail(401);
  const {data,error}=await client.rpc("works_read_client_quote",{p_proposal:id});
  if(error)return fail(503);
  const quote=Array.isArray(data)?data[0]:data;
  if(!quote)return fail(404);
  // SQL exposes only a sanitized issued version, revalidating approved identity.
  return NextResponse.json({quote},{headers});
 }catch{return fail(503);}
}
