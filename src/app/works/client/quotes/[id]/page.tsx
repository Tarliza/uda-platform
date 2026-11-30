import type {Metadata} from "next";
import {notFound,redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import ClientQuoteAcknowledgement from "./acknowledgement";
export const dynamic="force-dynamic";
export const metadata:Metadata={
 title:"UDA Works private client quotation",robots:{index:false,follow:false}
};
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export default async function PrivateClientQuote({params}:{params:Promise<{id:string}>}){
 if(process.env.WORKS_CLIENT_QUOTES_ENABLED!=="true"||
    process.env.WORKS_CLIENT_IDENTITY_DB_READY!=="true"||
    process.env.WORKS_W3_DB_READY!=="true")notFound();
 const {id}=await params;
 if(!uuid.test(id))notFound();
 let supabase:Awaited<ReturnType<typeof createSupabaseServerClient>>;
 try{supabase=await createSupabaseServerClient();}catch{notFound();}
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user||!user.email_confirmed_at)redirect("/sign-in");
 const {data,error}=await supabase.rpc("works_read_client_quote",{p_proposal:id});
 if(error)notFound();
 const q=Array.isArray(data)?data[0]:data;
 if(!q)notFound();
 // Commercial terms link is a separate, non-optional release prerequisite.
 const configured=process.env.WORKS_APPROVED_COMMERCIAL_TERMS_URL;
 const termsVersion=process.env.WORKS_APPROVED_COMMERCIAL_TERMS_VERSION;
 let termsUrl:string|null=null;
 try{
  if(configured){
   const parsed=new URL(configured);
   if(parsed.protocol==="https:")termsUrl=parsed.toString();
  }
 }catch{termsUrl=null;}
 const cents=Number(q.price_cents)+Number(q.third_party_cents);
 return <main className="container content">
  <div className="eyebrow">UDA Works · Private quotation</div>
  <h1>{String(q.title)}</h1>
  <p>{String(q.summary)}</p>
  <p>Version {Number(q.proposal_version)} · ZAR · Valid through {String(q.valid_until)}</p>
  <p>Quoted project price: <strong>R{(Number(q.price_cents)/100).toFixed(2)}</strong></p>
  <p>Separately disclosed third-party costs: R{(Number(q.third_party_cents)/100).toFixed(2)}</p>
  <p>Total quoted amount (before any separately applicable charges): <strong>R{(cents/100).toFixed(2)}</strong></p>
  <p>Exact scope digest: <code>{String(q.scope_digest)}</code></p>
  <h2>Deliverables, exclusions and milestones</h2>
  <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(q.scope_details,null,2)}</pre>
  {process.env.WORKS_CLIENT_ACCEPTANCE_ENABLED==="true"&&termsUrl&&
   termsVersion===q.terms_version?
    <ClientQuoteAcknowledgement proposalId={id}
      scopeDigest={String(q.scope_digest)}
      termsVersion={String(q.terms_version)} termsUrl={termsUrl}/>:
    <p className="note">Acknowledgement is not available until approved matching
       commercial terms and independent client approval controls are in place.</p>}
  <p className="note">You cannot pay, upload files or start project delivery from this page.</p>
 </main>;
}
