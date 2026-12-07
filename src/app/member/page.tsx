import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasVerifiedAdultEligibility } from "@/lib/learning-eligibility";
import { signOut } from "./actions";
import OwnCourseProgress from "./own-course-progress";
import OwnProjectSubmissions from "./own-project-submissions";
import AssignedProjectReviews from "./assigned-project-reviews";
import ProjectEvidenceForm from "./project-evidence-form";
import MentorOperatorPanel from "./mentor-operator-panel";
import OwnAppealOutcomes from "./own-appeal-outcomes";

// Account authorization must always check the latest database state.
// Never reuse a rendered member page or a cached Supabase REST response.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export const metadata: Metadata = {
  title: "Member workspace (development)",
  robots: { index: false, follow: false },
};

export default async function MemberPage() {
  const supabase = await createSupabaseServerClient();
  // Verified by Supabase Auth rather than trusting an unverified cookie payload.
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.is_anonymous) redirect("/sign-in");

  // The existing RLS policy permits only this user's row.
  const { data: profile, error: profileError } = await supabase
    .from("member_profiles")
    .select("username,account_status,is_minor")
    .eq("user_id", user.id)
    .maybeSingle();
  const verifiedAdult = await hasVerifiedAdultEligibility(supabase);

  // Fail closed on an RLS miss, missing provisioning or database/API error.
  // Only diagnostic error codes are logged; never log JWTs, emails, cookies,
  // passwords or private identity fields.
  if (profileError) {
    console.error("[UDA member] profile lookup failed", {
      code: profileError.code,
      status: profileError.details ? "database_error_with_details" : "database_error",
    });
  } else if (!profile) {
    console.warn("[UDA member] no RLS-visible member profile");
  } else if (profile.account_status !== "active") {
    console.info("[UDA member] account not active");
  }

  const allowed = !profileError && profile?.account_status === "active";

  return (
    <section className="container" style={{ paddingBlock: "4rem", maxWidth: 720 }}>
      <h1>UDA member workspace</h1>
      {allowed ? (
        <>
          <p>Signed in as {profile.username}.</p>
          {profile.is_minor === false && verifiedAdult ? (
            <>
              <OwnCourseProgress userId={user.id} />
              <p><a href="/member/certificates">My certificates</a> · <a href="/staff">Staff tools</a> (authorized staff only)</p>
              {process.env.UDA_PROJECT_SUBMISSIONS_PILOT === "1" ? (
                <>
                  <OwnProjectSubmissions userId={user.id} />
                  <ProjectEvidenceForm />
                  <OwnAppealOutcomes />
                  <AssignedProjectReviews userId={user.id} />
                  <MentorOperatorPanel />
                </>
              ) : null}
            </>
          ) : (
            <p role="status">{profile.is_minor === false
              ? "Account-saved learning is available only to currently verified adults. All free courses remain available without an account."
              : "Account-saved progress is unavailable for younger members until approved safeguards are active. All free courses remain available without an account."}</p>
          )}
        </>
      ) : (
        <div role="status">
          <h2>Account access is not enabled</h2>
          <p>
            This account cannot access member features. Profile provisioning and
            account verification must be completed through a trusted UDA process.
          </p>
        </div>
      )}
      <form action={signOut} style={{ marginTop: "2rem" }}>
        <button type="submit">Sign out</button>
      </form>
    </section>
  );
}
