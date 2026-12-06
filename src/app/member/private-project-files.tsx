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
  const removalEnabled=owner&&files.length>0&&
    process.env.UDA_EVIDENCE_REMOVAL_REQUEST_PILOT==="1";
  const {data:requests,error:requestError}=removalEnabled
    ? await supabase.from("uda_project_evidence_deletion_requests")
      .select("status").eq("submission_id",submissionId).limit(1)
    : {data:null,error:null};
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
      {owner&&!files.length?<ProjectFileUploadForm submissionId={submissionId}/>:null}
      {removalEnabled && !requestError ? (
        requests?.length ? <p role="status">Removal request pending human review. Your file remains stored.</p>
        : <EvidenceRemovalRequestForm submissionId={submissionId}/>
      ):null}
    </section>
  );
}
