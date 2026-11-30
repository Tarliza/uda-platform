import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {readBoundedJSON} from "@/lib/works/request-body";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const deny=(status:number)=>NextResponse.json({error:"Proposal drafting unavailable."},{status,headers});
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const isText=(value:unknown,min:number,max:number)=>
  typeof value==="string"&&value.trim().length>=min&&value.trim().length<=max;
const isCents=(value:unknown)=>typeof value==="number"&&
  Number.isSafeInteger(value)&&value>=0&&value<=10000000000;
type ProposalRequest={
  enquiryId:string;expectedVersion:number;title:string;summary:string;
  scope:Record<string,unknown>;priceCents:number;thirdPartyCents:number;
  termsVersion:string;privacyVersion:string;validUntil:string;
};
function isDraft(value:unknown):value is ProposalRequest {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const p=value as Record<string,unknown>;
  const keys=["enquiryId","expectedVersion","title","summary","scope","priceCents",
    "thirdPartyCents","termsVersion","privacyVersion","validUntil"];
  if(Object.keys(p).some(k=>!keys.includes(k))||keys.some(k=>!(k in p)))return false;
  if(typeof p.enquiryId!=="string"||!uuid.test(p.enquiryId)||
     !Number.isSafeInteger(p.expectedVersion)||Number(p.expectedVersion)<0||
     Number(p.expectedVersion)>99||
     !isText(p.title,5,120)||!isText(p.summary,30,1200)||
     !isCents(p.priceCents)||!isCents(p.thirdPartyCents)||
     !isText(p.termsVersion,3,64)||!isText(p.privacyVersion,3,64)||
     typeof p.validUntil!=="string"||!/^(\d{4})-(\d{2})-(\d{2})$/.test(p.validUntil))
    return false;
  const scope=p.scope;
  if(!scope||typeof scope!=="object"||Array.isArray(scope))return false;
  const s=scope as Record<string,unknown>;
  const required=["deliverables","exclusions","dependencies","milestones","revisionsIncluded","supportDays"];
  if(Object.keys(s).some(k=>!required.includes(k))||required.some(k=>!(k in s)))return false;
  if(!["deliverables","exclusions","dependencies"].every(k=>
    Array.isArray(s[k])&&s[k].length>=1&&s[k].length<=15&&
    s[k].every((v:unknown)=>isText(v,8,400))))return false;
  if(!Array.isArray(s.milestones)||s.milestones.length<1||s.milestones.length>10||
     !s.milestones.every((m:unknown,i:number)=>{
       if(!m||typeof m!=="object"||Array.isArray(m))return false;
       const item=m as Record<string,unknown>;
       return Object.keys(item).every(k=>["sequence","label","acceptanceCriteria"].includes(k))&&
         item.sequence===i+1&&isText(item.label,5,120)&&isText(item.acceptanceCriteria,12,500);
     }))return false;
  return typeof s.revisionsIncluded==="number"&&Number.isSafeInteger(s.revisionsIncluded)&&
    s.revisionsIncluded>=0&&s.revisionsIncluded<=20&&
    typeof s.supportDays==="number"&&Number.isSafeInteger(s.supportDays)&&
    s.supportDays>=0&&s.supportDays<=365;
}

/** Staff-only, explicitly disabled until W3 database and operating approvals. */
export async function POST(request:NextRequest){
  if(process.env.WORKS_W3_PROPOSALS_ENABLED!=="true"||
     process.env.WORKS_W3_WRITES_ENABLED!=="true"||
     process.env.WORKS_W3_DB_READY!=="true"||
     process.env.WORKS_STAFF_QUEUE_ENABLED!=="true")return deny(503);
  const origin=process.env.WORKS_STAFF_TRUSTED_ORIGIN;
  if(!origin||request.headers.get("origin")!==origin)return deny(403);
  if(!request.headers.get("content-type")?.startsWith("application/json"))return deny(415);
  let proposal:unknown;
  try{proposal=await readBoundedJSON(request,15000);}
  catch{return deny(400);}
  if(!isDraft(proposal))return deny(400);
  try{
    const supabase=await createSupabaseServerClient();
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError||!user)return deny(401);
    const {data:grant,error:grantError}=await supabase.from("works_staff_grants")
      .select("role").eq("user_id",user.id).eq("active",true)
      .eq("role","lead").limit(1).maybeSingle();
    if(grantError||!grant)return deny(403);
    const {data,error}=await supabase.rpc("works_create_proposal_draft",{
      p_enquiry:proposal.enquiryId,p_expected_version:proposal.expectedVersion,
      p_title:proposal.title.trim(),p_summary:proposal.summary.trim(),
      p_scope:proposal.scope,p_price_cents:proposal.priceCents,
      p_third_party_cents:proposal.thirdPartyCents,
      p_terms:proposal.termsVersion,p_privacy:proposal.privacyVersion,
      p_valid_until:proposal.validUntil,
    });
    if(error)return deny(503);
    const result=Array.isArray(data)?data[0]:data;
    if(result?.outcome!=="draft_created"||
       typeof result?.proposal_id!=="string")return deny(409);
    return NextResponse.json({id:result.proposal_id,version:result.proposal_version,
      status:"draft"},{status:201,headers});
  }catch{return deny(503);}
}
