"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createEvidenceRemovalAdminClient,
  hasEvidenceRemovalAdminConfig,
} from "@/lib/supabase/evidence-removal-admin";
import { parseForm, safeMessage } from "@/lib/uda-rpc";

const objectKeyPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.txt$/i;

function pilotEnabled(): boolean {
  return process.env.UDA_EVIDENCE_REMOVAL_DISPOSITION_PILOT === "1" &&
    process.env.UDA_EVIDENCE_REMOVAL_REQUEST_PILOT === "1" &&
    process.env.UDA_PRIVATE_STORAGE_PILOT === "1" &&
    process.env.UDA_PROJECT_SUBMISSIONS_PILOT === "1";
}

async function removeApprovedEvidence(requestId: string): Promise<never> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.is_anonymous) redirect("/sign-in");

  const { data: objectKey, error: keyError } = await supabase.rpc(
    "get_uda_evidence_removal_object",
    { p_request_id: requestId },
  );
  if (keyError || typeof objectKey !== "string" || !objectKeyPattern.test(objectKey)) {
    console.error("[UDA evidence removal] object lookup failed", { code: keyError?.code ?? "invalid_result" });
    redirect("/staff?error=" + encodeURIComponent("The approved private file could not be located."));
  }

  const slash = objectKey.indexOf("/");
  const folder = objectKey.slice(0, slash);
  const filename = objectKey.slice(slash + 1);
  const storage = createEvidenceRemovalAdminClient().storage.from("uda-project-evidence-private");
  const { data: before, error: listError } = await storage.list(folder, { limit: 100, search: filename });
  if (listError) {
    console.error("[UDA evidence removal] storage listing failed", { code: listError.name });
    redirect("/staff?error=" + encodeURIComponent("The private file could not be checked. The approved request remains queued."));
  }

  if ((before ?? []).some((file) => file.name === filename)) {
    const { error: removeError } = await storage.remove([objectKey]);
    if (removeError) {
      console.error("[UDA evidence removal] storage delete failed", { code: removeError.name });
      redirect("/staff?error=" + encodeURIComponent("The private file was not removed. The approved request remains queued."));
    }
    const { data: after, error: verifyError } = await storage.list(folder, { limit: 100, search: filename });
    if (verifyError || (after ?? []).some((file) => file.name === filename)) {
      console.error("[UDA evidence removal] deletion verification failed", { code: verifyError?.name ?? "object_still_present" });
      redirect("/staff?error=" + encodeURIComponent("File removal could not be verified. The approved request remains queued."));
    }
  }

  const { error: completeError } = await supabase.rpc(
    "complete_uda_evidence_removal",
    { p_request_id: requestId },
  );
  if (completeError) {
    console.error("[UDA evidence removal] completion failed", { code: completeError.code });
    redirect("/staff?error=" + encodeURIComponent(safeMessage(completeError.message)));
  }
  revalidatePath("/member");
  revalidatePath("/staff");
  redirect("/staff?notice=" + encodeURIComponent("Private evidence file removed and the decision audited."));
}

export async function decideEvidenceRemoval(form: FormData): Promise<never> {
  const parsed = parseForm(form, [
    { name: "requestId", arg: "p_request_id", kind: "uuid" },
    { name: "disposition", arg: "p_disposition", kind: "enum", values: ["approved", "rejected"] },
    { name: "reason", arg: "p_reason", kind: "text", min: 20, max: 500 },
    { name: "approval", arg: "p_approval", kind: "uuid" },
  ]);
  if (!parsed.ok) {
    redirect("/staff?error=" + encodeURIComponent("Check the evidence-removal decision details and try again."));
  }
  if (!pilotEnabled()) {
    redirect("/staff?error=" + encodeURIComponent("Evidence-removal disposition is not enabled."));
  }
  if (parsed.args.p_disposition === "approved" && !hasEvidenceRemovalAdminConfig()) {
    redirect("/staff?error=" + encodeURIComponent("Private Storage removal is unavailable; the request was not approved."));
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.is_anonymous) redirect("/sign-in");

  const { error } = await supabase.rpc("decide_uda_evidence_removal_request", {
    ...parsed.args,
    p_retention_cleared: form.get("retentionCleared") === "on",
    p_appeals_cleared: form.get("appealsCleared") === "on",
    p_safeguarding_cleared: form.get("safeguardingCleared") === "on",
    p_legal_hold_cleared: form.get("legalHoldCleared") === "on",
  });
  if (error) {
    console.error("[UDA evidence removal] disposition failed", { code: error.code });
    redirect("/staff?error=" + encodeURIComponent(safeMessage(error.message)));
  }
  if (parsed.args.p_disposition === "rejected") {
    revalidatePath("/member");
    revalidatePath("/staff");
    redirect("/staff?notice=" + encodeURIComponent("Evidence removal request declined; the file remains stored."));
  }
  return removeApprovedEvidence(String(parsed.args.p_request_id));
}

export async function completeApprovedEvidenceRemoval(form: FormData): Promise<never> {
  const parsed = parseForm(form, [{ name: "requestId", arg: "p_request_id", kind: "uuid" }]);
  if (!parsed.ok || !pilotEnabled()) {
    redirect("/staff?error=" + encodeURIComponent("Evidence-removal disposition is unavailable."));
  }
  if (!hasEvidenceRemovalAdminConfig()) {
    redirect("/staff?error=" + encodeURIComponent("Private Storage removal is unavailable."));
  }
  return removeApprovedEvidence(String(parsed.args.p_request_id));
}
