/**
 * Advisory-only candidate ranking. Never assigns work or verifies skills.
 * Input evidence and conflict declarations must be verified by a trusted operator.
 * Do not use client PII or demographic attributes as ranking signals.
 */
export function rankWorksCandidates(candidates, requiredSkills) {
  if (!Array.isArray(candidates) || !Array.isArray(requiredSkills) ||
    requiredSkills.length === 0 || !requiredSkills.every(v => typeof v === "string" && v.trim()))
    return { eligible: [], excluded: [], error: "invalid_input" };
  const eligible = [], excluded = [];
  const seen = new Set();
  for (const item of candidates) {
    if (!item || typeof item.id !== "string" || !/^[a-zA-Z0-9_-]{3,64}$/.test(item.id) || seen.has(item.id)) {
      excluded.push({ id: null, reason: "invalid_or_duplicate_id" }); continue;
    }
    seen.add(item.id);
    if (item.verified !== true || item.active !== true || item.conflictDeclared !== false ||
      item.supervisorApproved !== true || !Number.isSafeInteger(item.paidOpportunities) ||
      item.paidOpportunities < 0 || !Array.isArray(item.skills)) {
      excluded.push({ id: item.id, reason: "eligibility_or_conflict_gate" }); continue;
    }
    if (!requiredSkills.every(skill => item.skills.includes(skill))) {
      excluded.push({ id: item.id, reason: "skills_baseline_unmet" }); continue;
    }
    eligible.push({ id: item.id, paidOpportunities: item.paidOpportunities });
  }
  eligible.sort((a,b) => a.paidOpportunities - b.paidOpportunities || a.id.localeCompare(b.id));
  return { eligible, excluded, error: null };
}
