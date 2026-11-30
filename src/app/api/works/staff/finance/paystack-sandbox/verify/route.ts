import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";
import {fetchVerifiedSandboxPayment} from "@/lib/works/paystack-sandbox";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const blocked=(status:number)=>NextResponse.json(
 {error:"Sandbox payment verification unavailable."},{status,headers});
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export async function POST(request:NextRequest){
 if(process.env.WORKS_PAYSTACK_SANDBOX_ENABLED!=="true"||
    process.env.WORKS_CONTROLLED_FINANCE_ENABLED!=="true"||
    process.env.WORKS_FINANCE_DB_READY!=="true"||
    process.env.WORKS_W5_DB_READY!=="true")return blocked(503);
 const origin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
 if(!origin||request.headers.get("origin")!==origin)return blocked(403);
 const secret=process.env.PAYSTACK_TEST_SECRET_KEY;
 if(!secret||!secret.startsWith("sk_test_"))return blocked(503);
 if(!request.headers.get("content-type")?.startsWith("application/json"))
  return blocked(415);
 let body:unknown;
 try{body=await readBoundedJSON(request,500);}catch{return blocked(400);}
 if(!body||typeof body!=="object"||Array.isArray(body)||
  Object.keys(body).length!==1||!("invoiceId" in body))return blocked(400);
 const invoiceId=(body as {invoiceId?:unknown}).invoiceId;
 if(typeof invoiceId!=="string"||!uuid.test(invoiceId))return blocked(400);
 try{
  const db=await createSupabaseServerClient();
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||!user)return blocked(401);
  const {data:aal,error:aalError}=
   await db.auth.mfa.getAuthenticatorAssuranceLevel();
  if(aalError||aal?.currentLevel!=="aal2")return blocked(403);
  const {data:staff,error:staffError}=await db.from("works_staff_grants")
   .select("role").eq("user_id",user.id).eq("role","lead")
   .eq("active",true).limit(1).maybeSingle();
  if(staffError||!staff)return blocked(403);
  const {data:invoice,error:invoiceError}=await db.from("works_invoice_drafts")
   .select("id,project_id,status,total_cents,currency").eq("id",invoiceId)
   .limit(1).maybeSingle();
  if(invoiceError||!invoice||invoice.status!=="issued"||
   invoice.currency!=="ZAR"||!Number.isSafeInteger(invoice.total_cents)||
   invoice.total_cents<1)return blocked(404);
  const {data:member,error:memberError}=await db.from("works_project_access")
   .select("project_role").eq("project_id",invoice.project_id)
   .eq("user_id",user.id).eq("project_role","lead").eq("active",true)
   .limit(1).maybeSingle();
  if(memberError||!member)return blocked(403);
  const result=await fetchVerifiedSandboxPayment(
   invoiceId,invoice.total_cents,secret
  );
  if(!result)return blocked(409);
  return NextResponse.json({
   status:"sandbox_payment_verified_not_recorded",
   provider:"Paystack",domain:"test",
   reference:result.reference,providerTransactionId:result.providerId,
   note:"Sandbox verification only: invoice status has not changed."
  },{status:200,headers});
 }catch{return blocked(503);}
}
