import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic="force-dynamic";
export const fetchCache="force-no-store";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request:Request,
  {params}:{params:Promise<{submissionId:string;fileId:string}>},
) {
  const security={"Cache-Control":"private, no-store, max-age=0",
    "X-Content-Type-Options":"nosniff"};
  const denied=()=>new Response("Not found",{status:404,headers:security});
  if(process.env.UDA_PRIVATE_STORAGE_PILOT!=="1" ||
     process.env.UDA_PROJECT_SUBMISSIONS_PILOT!=="1") return denied();
  const {submissionId,fileId}=await params;
  if(!uuid.test(submissionId) || !uuid.test(fileId)) return denied();
  try {
    const supabase=await createSupabaseServerClient();
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError || !user || user.is_anonymous) return denied();
    const {data:profile,error:profileError}=await supabase.from("member_profiles")
      .select("account_status,is_minor").eq("user_id",user.id).maybeSingle();
    if(profileError || profile?.account_status!=="active" || profile.is_minor!==false) return denied();
    // The Storage GET uses the same user's access token. RLS independently
    // checks ownership or the current verified role AND assignment.
    const {data,error}=await supabase.storage.from("uda-project-evidence-private")
      .download(submissionId+"/"+fileId+".txt");
    if(error || !data || data.size>65536) return denied();
    return new Response(await data.arrayBuffer(),{
      status:200,
      headers:{...security,"Content-Type":"text/plain; charset=utf-8",
        "Content-Disposition":"attachment; filename=\"uda-project-evidence.txt\""},
    });
  } catch {
    return denied();
  }
}
