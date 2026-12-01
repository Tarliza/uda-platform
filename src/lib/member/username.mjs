/**
 * The public.member_profiles_username_check database constraint uses
 * ^[a-z][a-z0-9_]{2,29}$. Keep the browser and server rules aligned.
 * Pure function; this is validation, never authorization.
 * @param {unknown} candidate
 * @returns {candidate is string}
 */
export function isValidMemberUsername(candidate) {
  return typeof candidate === "string" &&
    /^[a-z][a-z0-9_]{2,29}$/.test(candidate);
}
