/**
 * Offline, pure UDA A2 self-reported age screening helper.
 * No side effects, storage, external services or activation permissions.
 * A claimed adult is never a verified adult. Do not log inputs.
 */
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
function parseCalendarDate(value) {
  if (typeof value !== 'string') return null;
  const m = ISO_DATE.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1 || year > 9999 || month < 1 || month > 12) return null;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day < 1 || day > days[month - 1]) return null;
  return { year, month, day };
}
function compareDate(a, b) {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}
/**
 * @param {string} claimedDob YYYY-MM-DD (never logged or persisted here)
 * @param {string} localCheckDate YYYY-MM-DD, supplied by a trusted caller in the business timezone
 * @returns {{category:'self_reported_adult_unverified'|'adult_screen_not_passed'|'invalid', requiresManualVerification:boolean}}
 */
export function screenClaimedAdultAge(claimedDob, localCheckDate) {
  const dob = parseCalendarDate(claimedDob);
  const today = parseCalendarDate(localCheckDate);
  if (!dob || !today || compareDate(dob, today) > 0) {
    return { category: 'invalid', requiresManualVerification: false };
  }
  const turning18 = { year: dob.year + 18, month: dob.month, day: dob.day };
  // Conservative provisional choice: 29 Feb birth in a non-leap 18th year
  // does not pass on 28 Feb; 1 March is the first screen-passing day.
  // Legal/business review must approve this convention before live use.
  const claimedAdult = compareDate(today, turning18) >= 0;
  return claimedAdult
    ? { category: 'self_reported_adult_unverified', requiresManualVerification: true }
    : { category: 'adult_screen_not_passed', requiresManualVerification: false };
}
