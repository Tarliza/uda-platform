import "server-only";

export const WORKS_BUCKET="works-private-quarantine";
export const MAX_WORKS_FILE_BYTES=5*1024*1024;
export const ALLOWED_WORKS_MIMES=new Set([
 "application/pdf","image/png","image/jpeg","text/plain"
]);
export const WORKS_UUID=/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
export const artifactPath=(projectId:string,artifactId:string)=>
 `${projectId}/${artifactId}/file`;

/** Advisory MIME signature validation. Quarantine + independent antivirus
 * scanning and rights approval remain mandatory before any download.
 */
export function matchesContentSignature(bytes:Uint8Array,mime:string):boolean{
 if(bytes.byteLength===0)return false;
 if(mime==="application/pdf"){
  return bytes.byteLength>=5&&String.fromCharCode(...bytes.subarray(0,5))==="%PDF-";
 }
 if(mime==="image/png"){
  const signature=[137,80,78,71,13,10,26,10];
  return signature.every((value,index)=>bytes[index]===value);
 }
 if(mime==="image/jpeg"){
  return bytes.byteLength>=4&&bytes[0]===255&&bytes[1]===216&&
   bytes[2]===255&&bytes[bytes.byteLength-2]===255&&bytes[bytes.byteLength-1]===217;
 }
 if(mime==="text/plain"){
  try{
   const decoded=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
   return !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(decoded);
  }catch{return false;}
 }
 return false;
}
export async function boundedUploadBytes(
 stream:ReadableStream<Uint8Array>|null,
 maxBytes=MAX_WORKS_FILE_BYTES
):Promise<Uint8Array>{
 if(!stream)throw new Error("empty_body");
 const reader=stream.getReader();
 const chunks:Uint8Array[]=[];
 let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   if(!value)continue;
   total+=value.byteLength;
   if(total>maxBytes)throw new Error("too_large");
   chunks.push(value);
  }
 }finally{reader.releaseLock();}
 if(total===0)throw new Error("empty_body");
 const output=new Uint8Array(total);
 let offset=0;
 for(const chunk of chunks){output.set(chunk,offset);offset+=chunk.byteLength;}
 return output;
}
