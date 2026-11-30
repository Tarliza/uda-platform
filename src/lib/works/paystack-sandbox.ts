import {createHmac,timingSafeEqual} from "node:crypto";

/** Server-only adapter: never accept an event as paid solely on a browser
 * callback or a signed webhook. The provider's verify endpoint and the
 * exact invoice reference/amount/currency must also agree.
 */
export function verifyPaystackSignature(
 body:Uint8Array,signature:string|null,secret:string
):boolean{
 if(!secret||!signature||!/^[a-f0-9]{128}$/i.test(signature))return false;
 const expected=createHmac("sha512",secret).update(body).digest();
 const supplied=Buffer.from(signature,"hex");
 return supplied.length===expected.length&&timingSafeEqual(supplied,expected);
}
export type VerifiedPayment={
 reference:string;amount:number;currency:"ZAR";providerId:string;
};
export function parseVerifiedPaystackTransaction(
 result:unknown,expected:{reference:string;amount:number;currency:"ZAR"}
):VerifiedPayment|null{
 if(!result||typeof result!=="object")return null;
 const outer=result as Record<string,unknown>;
 if(outer.status!==true||!outer.data||typeof outer.data!=="object")return null;
 const data=outer.data as Record<string,unknown>;
 if(data.domain!=="test"||data.status!=="success"||
   data.currency!==expected.currency||data.reference!==expected.reference||
   !Number.isSafeInteger(data.amount)||data.amount!==expected.amount||
   (typeof data.id!=="string"&&typeof data.id!=="number"))return null;
 const providerId=String(data.id);
 if(!/^\d{1,20}$/.test(providerId))return null;
 return {reference:expected.reference,amount:expected.amount,
  currency:"ZAR",providerId};
}
export function makePaymentReference(invoiceId:string):string{
 if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(invoiceId))
 throw new Error("invalid_invoice");
 return "uda_sbx_"+invoiceId.replaceAll("-","");
}

/** Strict, read-only Paystack TEST transaction re-verification.
 * This never initializes a checkout, marks an invoice paid, or refunds.
 */
export async function fetchVerifiedSandboxPayment(
 invoiceId:string,
 expectedAmount:number,
 testSecret:string,
 transport:typeof fetch=fetch
):Promise<VerifiedPayment|null>{
 if(!testSecret.startsWith("sk_test_")||
  !Number.isSafeInteger(expectedAmount)||expectedAmount<1||
  expectedAmount>10000000000)return null;
 let reference:string;
 try{reference=makePaymentReference(invoiceId);}catch{return null;}
 try{
  const response=await transport(
   "https://api.paystack.co/transaction/verify/"+encodeURIComponent(reference),{
    method:"GET",
    headers:{"Authorization":"Bearer "+testSecret,
     "Accept":"application/json"},
    cache:"no-store",
    signal:AbortSignal.timeout(6000)
   });
  if(!response.ok)return null;
  const body=await response.text();
  if(body.length>20000)return null;
  return parseVerifiedPaystackTransaction(JSON.parse(body),{
   reference,amount:expectedAmount,currency:"ZAR"
  });
 }catch{return null;}
}
