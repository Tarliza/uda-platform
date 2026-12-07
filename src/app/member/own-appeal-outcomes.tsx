import { createSupabaseServerClient } from "@/lib/supabase/server";

type Decision = { appeal_id: string; outcome: string; rationale: string; decided_at: string };
const OUTCOME: Record<string, string> = {
  upheld_reassessment: "Upheld. A new independent assessment will be arranged by a different assessor.",
  dismissed: "Dismissed. The original decision stands.",
};

/** Learner-facing recorded appeal outcomes. Row level security limits rows to this learner. */
export default async function OwnAppealOutcomes() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("uda_project_appeal_decisions")
    .select("appeal_id,outcome,rationale,decided_at")
    .order("decided_at", { ascending: false });
  if (error) return <p role="status">Appeal outcomes are unavailable right now.</p>;
  const rows = (data ?? []) as Decision[];
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="appeal-outcomes">
      <h3 id="appeal-outcomes">Appeal outcomes</h3>
      <ul>
        {rows.map((d) => (
          <li key={d.appeal_id}>
            <strong>{OUTCOME[d.outcome] ?? d.outcome}</strong> ({new Date(d.decided_at).toISOString().slice(0, 10)})
            <br />Reviewer&rsquo;s recorded rationale: {d.rationale}
          </li>
        ))}
      </ul>
    </section>
  );
}
