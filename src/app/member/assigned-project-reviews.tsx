import { createSupabaseServerClient } from "@/lib/supabase/server";
import ProjectRevisionForm from "./project-revision-form";
import PrivateProjectFiles from "./private-project-files";
import ProjectRubricForm from "./project-rubric-form";

/**
 * Only explicitly assigned submissions are visible to this account.
 * RLS verifies the current assignment for every query; a token alone is not
 * sufficient. Read-only until mentor verification and the review workflow's
 * immutable audit/appeal controls have been approved.
 */
export default async function AssignedProjectReviews({
  userId,
}: {
  userId: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { data: assignments, error: assignmentError } = await supabase
    .from("project_review_assignments")
    .select("submission_id,revoked_at")
    .eq("mentor_id", userId)
    .is("revoked_at", null)
    .limit(30);

  if (assignmentError || !assignments?.length) {
    // Do not turn unauthorized schema errors into a membership oracle.
    return null;
  }

  const { data: submissions, error: submissionError } = await supabase
    .from("learner_project_submissions")
    .select("id,pathway_key,project_key,attempt_number,status,evidence_text")
    .in("id", assignments.map((item) => item.submission_id))
    .limit(30);

  if (submissionError || !submissions?.length) {
    return null;
  }

  const competencyEnabled=process.env.UDA_COMPETENCY_REVIEW_PILOT==="1";
  const rubricResult=competencyEnabled ? await supabase
    .from("uda_project_rubric_assessments")
    .select("id,submission_id,correctness,explanation,testing,accessibility,observations")
    .in("submission_id",submissions.map(item=>item.id)) : null;
  const rubrics=rubricResult?.error ? [] : (rubricResult?.data ?? []);
  return (
    <section aria-labelledby="uda-assigned-reviews-heading" style={{ marginTop: "2rem" }}>
      <h2 id="uda-assigned-reviews-heading">Projects assigned to you</h2>
      <p>
        Assignments are granted by trusted UDA staff. This view does not grant
        permission to change a project status or verify competency.
      </p>
      <ul>
        {submissions.map((submission) => (
          <li key={submission.id}>
            <h3>{submission.project_key.replaceAll("-", " ")}</h3>
            <p>
              {submission.pathway_key.replaceAll("-", " ")} — attempt{" "}
              {submission.attempt_number} — {submission.status}
            </p>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{submission.evidence_text}</pre>
            <PrivateProjectFiles submissionId={submission.id} />
            <ProjectRevisionForm submissionId={submission.id} />
            {competencyEnabled && !rubricResult?.error && (
              rubrics.find(r=>r.submission_id===submission.id)
              ? <p>Evidence rubric recorded for independent verification.</p>
              : <ProjectRubricForm submissionId={submission.id}/>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
