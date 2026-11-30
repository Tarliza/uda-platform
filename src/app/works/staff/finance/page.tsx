import type {Metadata} from "next";
import {notFound,redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import FinanceInvoiceDraft from "./invoice-draft";
import FinanceInvoiceActions from "./invoice-actions";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"UDA Works private finance review",
 robots:{index:false,follow:false}};
/** Read-only, default-off draft records. Not an invoice issuance portal. */
export default async function WorksFinance(){
 if(process.env.WORKS_W5_FINANCE_ENABLED!=="true"||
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
 // Two independent RLS checks are required: active project lead membership
 // for financial rows, plus active overall staff grant above.
 const {data:invoices,error}=await supabase.from("works_invoice_drafts")
  .select("id,invoice_ref,description,currency,subtotal_cents,tax_cents,third_party_cents,total_cents,status,due_on")
  .order("created_at",{ascending:false}).limit(20);
 if(error)notFound();
 const writeEnabled=process.env.WORKS_CONTROLLED_FINANCE_ENABLED==="true"&&
   process.env.WORKS_FINANCE_DB_READY==="true";
 return <main className="container content">
  <div className="eyebrow">UDA Works · Restricted finance</div>
  <h1>Unissued billing review</h1>
  <p>Review figures in South African rand. This dashboard cannot issue invoices,
   request payment, change taxes, reconcile refunds or access client payment details.</p>
  {writeEnabled&&staff.role==="lead"&&<FinanceInvoiceDraft/>}
  {invoices?.length?<ul>{invoices.map(i=><li key={i.id}>
   <strong>{String(i.invoice_ref)}</strong> · {String(i.status)}
   <p>{String(i.description)}</p>
   <p>Proposed subtotal: R{(Number(i.subtotal_cents)/100).toFixed(2)}; tax amount:
    R{(Number(i.tax_cents)/100).toFixed(2)}; third-party costs:
    R{(Number(i.third_party_cents)/100).toFixed(2)}</p>
   <p>Draft total: R{(Number(i.total_cents)/100).toFixed(2)} ·
    Due date: {String(i.due_on)}</p>
   {writeEnabled&&<FinanceInvoiceActions invoiceId={i.id} status={i.status} staffRole={staff.role}/>}
  </li>)}</ul>:<p>No invoice drafts available.</p>}
  <p className="note">Only current project leads and independent reviewers can view their project invoices.
   No payments, bank details or card records are stored here.</p>
 </main>;
}
