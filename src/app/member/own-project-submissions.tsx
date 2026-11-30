import { createSupabaseServerClient } from "@/lib/supabase/server";
import ProjectResubmissionForm from "./project-resubmission-form";
import PrivateProjectFiles from "./private-project-files";
import ProjectAssessmentAppealForm from "./project-assessment-appeal-form";

/**
 * Read-only launch candidate. Enable only when a reviewed project-submission
 * schema has been applied to a disposable / explicitly approved environment.
 * No object keys or file URLs are displayed: object access needs a separate
 * audited private-storage workflow.
 */
export default async function OwnProjectSubmissions({
  userId,
}: {
  userId: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { data: submissions, error } = await supabase
    .from("learner_project_submissions")
    .select("id,pathway_key,project_key,attempt_number,status,created_at")
    .eq("learner_id", userId)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    return (
      <section aria-labelledby="uda-submissions-heading">
        <h2 id="uda-submissions-heading">Your practical projects</h2>
        <p role="status">Project records are temporarily unavailable.</p>
      </section>
    );
  }

  const ids = (submissions ?? []).map((item) => item.id);
  const reviews = ids.length
    ? await supabase
        .from("project_review_feedback")
        .select("submission_id,outcome,feedback_text,created_at")
        .in("submission_id", ids)
        .order("created_at", { ascending: false })
        .limit(60)
    : null;

  const competencyEnabled=process.env.UDA_COMPETENCY_REVIEW_PILOT==="1";
  const rubricResult=competencyEnabled&&ids.length
    ?await supabase.from("uda_project_rubric_assessments")
      .select("id,submission_id,correctness,explanation,testing,accessibility,observations")
      .in("submission_id",ids)
    :null;
  const rubrics=rubricResult?.error?[]:(rubricResult?.data??[]);
  const checksResult=competencyEnabled&&rubrics.length
    ?await supabase.from("uda_project_independent_checks")
      .select("assessment_id,decision,rationale").in("assessment_id",rubrics.map(r=>r.id))
    :null;
  const checks=checksResult?.error?[]:(checksResult?.data??[]);
  const appealsEnabled=competencyEnabled&&process.env.UDA_ASSESSMENT_APPEALS_PILOT==="1";
  const appealsResult=appealsEnabled&&checks.length
    ?await supabase.from("uda_project_assessment_appeals")
      .select("assessment_id,status").in("assessment_id",checks.map(check=>check.assessment_id))
    :null;
  const appeals=appealsResult?.error?[]:(appealsResult?.data??[]);
  return (
    <section aria-labelledby="uda-submissions-heading" style={{ marginTop: "2rem" }}>
      <h2 id="uda-submissions-heading">Your practical projects</h2>
      <p>Only submissions belonging to your account appear here. Feedback is for learning, not a verified certificate.</p>
      {submissions?.length ? (
        <ul>
          {submissions.map((item) => (
            <li key={item.id}>
              <h3>{item.project_key.replaceAll("-", " ")}</h3>
              <p>{item.pathway_key.replaceAll("-", " ")} — attempt {item.attempt_number} — {item.status}</p>
              <PrivateProjectFiles submissionId={item.id} owner/>
              {competencyEnabled && rubrics.filter(r=>r.submission_id===item.id).map(r=>{
                const check=checks.find(d=>d.assessment_id===r.id);
                return <div key={r.id}>
                  <p><strong>Mentor evidence rubric:</strong> recorded for independent review.</p>
                  <p>{r.observations}</p>
                  <p>Functionality: {r.correctness?"Met":"Not yet"}; Explanation: {r.explanation?"Met":"Not yet"}; Testing: {r.testing?"Met":"Not yet"}; Accessibility: {r.accessibility?"Met":"Not yet"}</p>
                  {check?<p><strong>Independent evidence check:</strong> {check.decision==="evidence_sufficient"?"Evidence sufficient for pilot review":"Further work required"}. {check.rationale} No certificate has been issued.</p>
                    :<p>Independent evidence check pending. No certificate has been issued.</p>}
                  {appealsEnabled&&check&&!appealsResult?.error&&(
                    appeals.some(appeal=>appeal.assessment_id===r.id)
                      ?<p role="status">Your assessment appeal is awaiting independent review. Your assessment is unchanged.</p>
                      :<ProjectAssessmentAppealForm assessmentId={r.id}/>
                  )}
                </div>;
              })}
              {item.attempt_number === 1 &&
                !submissions.some((other) => other.project_key === item.project_key && other.attempt_number === 2) &&
                !reviews?.error && (reviews?.data ?? []).some((review) =>
                  review.submission_id === item.id && review.outcome === "changes_requested") ? (
                <ProjectResubmissionForm originalId={item.id}/>
              ) : null}
              {reviews?.error ? (
                <p>Feedback is temporarily unavailable.</p>
              ) : (
                <ul aria-label="Mentor feedback">
                  {(reviews?.data ?? [])
                    .filter((review) => review.submission_id === item.id)
                    .map((review, i) => (
                      <li key={item.id + "-" + i}>
                        <strong>{review.outcome === "accepted" ? "Mentor accepted evidence" : "Changes requested"}</strong>
                        <p>{review.feedback_text}</p>
                      </li>
                    ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p role="status">You have no project submissions yet.</p>
      )}
    </section>
  );
}
