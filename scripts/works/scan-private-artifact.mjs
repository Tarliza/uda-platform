#!/usr/bin/env node
/**
 * Opt-in, trusted internal antivirus worker for a single quarantined artifact.
 * Run ONLY in an isolated approved backend with a secret service-role key,
 * installed/updated ClamAV, no public endpoint, and no customer production
 * data until privacy/security approval. Never mark files clean if scan fails.
 */
import {createClient} from "@supabase/supabase-js";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const id=process.argv[2];
if(!id||!uuid.test(id)){
 console.error("Provide the exact quarantined artifact UUID");
 process.exit(2);
}
const url=process.env.SUPABASE_URL;
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
const approved=process.env.WORKS_PRIVATE_SCANNER_APPROVED==="true";
if(!url||!key||!approved){
 console.error("Scanner authorization or isolated service credentials missing");
 process.exit(2);
}
const scanner=spawnSync("clamscan",["--version"],{
 encoding:"utf8",timeout:10000
});
if(scanner.error||scanner.status!==0){
 console.error("ClamAV scanner is unavailable; file remains quarantined");
 process.exit(2);
}
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const {data:record,error:recordError}=await db.from("works_project_artifact_storage")
 .select("private_bucket,object_key").eq("artifact_id",id).maybeSingle();
const {data:meta,error:metaError}=await db.from("works_project_artifacts")
 .select("id,project_id,bytes,scan_status").eq("id",id).maybeSingle();
if(recordError||metaError||!record||!meta||meta.scan_status!=="pending"||
 record.private_bucket!=="works-private-quarantine"||
 record.object_key!==meta.project_id+"/"+id+"/file"){
 console.error("No valid pending reservation");
 process.exit(2);
}
const {data:blob,error:downloadError}=await db.storage
 .from("works-private-quarantine").download(record.object_key);
if(downloadError||!blob||blob.size!==Number(meta.bytes)||blob.size>5242880){
 console.error("Missing/mismatched file bytes; file remains quarantined");
 process.exit(2);
}
let tmp;
try{
 tmp=await mkdtemp(join(tmpdir(),"uda-works-scan-"));
 const bytes=Buffer.from(await blob.arrayBuffer());
 const file=join(tmp,"quarantine.bin");
 await writeFile(file,bytes,{mode:0o600,flag:"wx"});
 const scan=spawnSync("clamscan",["--no-summary",file],{
  encoding:"utf8",timeout:60000,maxBuffer:32768
 });
 // Exit 0 means clean; exit 1 means malware detected; everything else
 // including timeout or scanner errors MUST remain PENDING for triage.
 if(scan.error||![0,1].includes(scan.status)){
  console.error("Scanner errored; keeping artifact quarantined");
  process.exitCode=2;
 }else{
  const verdict=scan.status===0?"clean":"blocked";
  const sha=createHash("sha256").update(bytes).digest("hex");
  const reference="clamav-sha256:"+sha;
  const {data,error}=await db.rpc("works_record_scanner_verdict",{
   p_artifact:id,p_scanner:"ClamAV",p_scan_reference:reference,
   p_verdict:verdict
  });
  if(error||data!=="recorded"){
   console.error("Unable to persist trusted scan verdict; quarantine maintained");
   process.exitCode=2;
  }else{
   console.log("Recorded verified scanner verdict:",verdict,"for",id);
  }
 }
}finally{
 if(tmp)await rm(tmp,{recursive:true,force:true});
}
