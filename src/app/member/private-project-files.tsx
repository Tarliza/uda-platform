import {createSupabaseServerClient} from "@/lib/supabase/server";
import ProjectFileUploadForm from "./project-file-upload-form";
import EvidenceRemovalRequestForm from "./evidence-removal-request-form";

const filename=/^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.txt$/i;

export default async function PrivateProjectFiles({
  submissionId,owner=false,
}:{submissionId:string;owner?:boolean}) {
  if(process.env.UDA_PRIVATE_STORAGE_PILOT!=="1") return null;
  const supabase=await createSupabaseServerClient();
  const {data, error}=await supabase.storage.from("uda-project-evidence-private")
    .list(submissionId,{limit:20,sortBy:{column:"created_at",order:"desc"}});
  if(error) return <p role="status">Private evidence is unavailable.</p>;
  const files=(data??[]).flatMap(item=>{
    const match=filename.exec(item.name);
    return match ? [{id:match[1],name:item.name}]:[];
  });
  const removalEnabled=owner&&process.env.UDA_EVIDENCE_REMOVAL_REQUEST_PILOT==="1";
  const {data:requests,error:requestError}=removalEnabled
    ? await supabase.from("uda_project_evidence_deletion_requests")
      .select("status,requested_at").eq("submission_id",submissionId)
      .order("requested_at",{ascending:false}).limit(1)
    : {data:null,error:null};
  const latestRequest=requests?.[0];
  return (
    <section aria-label="Private evidence attachments">
      <h4>Private evidence files</h4>
      {files.length?(
        <ul>
          {files.map(item=><li key={item.id}>
            <a href={"/member/evidence/"+submissionId+"/"+item.id}>
              Download text evidence
            </a>
          </li>)}
        </ul>
      ):<p>No private files attached to this attempt.</p>}
      {owner&&!files.length&&(!removalEnabled||!requestError)&&!latestRequest
        ?<ProjectFileUploadForm submissionId={submissionId}/>:null}
      {removalEnabled && !requestError && latestRequest?.status === "pending_review"
        ? <p role="status">Removal request pending human review. Your file remains stored.</p>
        : null}
      {removalEnabled && !requestError && latestRequest?.status === "approved"
        ? <p role="status">Removal is approved and awaiting secure processing. Do not upload another file for this attempt.</p>
        : null}
      {removalEnabled && !requestError && latestRequest?.status === "completed"
        ? <p role="status">The private attachment was removed. The project record and audit history remain.</p>
        : null}
      {removalEnabled && !requestError && latestRequest?.status === "rejected"
        ? <p role="status">The removal request was declined; the attachment remains stored. You may request another review.</p>
        : null}
      {removalEnabled && !requestError && files.length>0&&
        (!latestRequest||latestRequest.status==="rejected")
        ? <EvidenceRemovalRequestForm submissionId={submissionId}/>
        : null}
    </section>
  );
}
