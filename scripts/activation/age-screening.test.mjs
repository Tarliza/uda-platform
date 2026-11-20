import assert from 'node:assert/strict';
import test from 'node:test';
import { screenClaimedAdultAge } from './age-screening.mjs';
const check = (dob, today) => screenClaimedAdultAge(dob, today);
test('exact 18th birthday passes as UNVERIFIED only', () => {
  assert.deepEqual(check('2008-11-18', '2026-11-18'), {
    category: 'self_reported_adult_unverified', requiresManualVerification: true,
  });
  assert.equal(check('2008-11-19', '2026-11-18').category, 'adult_screen_not_passed');
});
test('valid adult and younger claims are distinguished', () => {
  assert.equal(check('1990-01-01', '2026-11-18').category, 'self_reported_adult_unverified');
  assert.equal(check('2010-01-01', '2026-11-18').category, 'adult_screen_not_passed');
});
test('invalid and future dates fail closed', () => {
  for (const value of ['', '0000-01-01', '2026-02-29', '2007-04-31', '2000-13-01',
    '2000-00-01', '2000-12-00', 'not-a-date', '2026/11/18', '2026-11-19', null]) {
    assert.equal(check(value, '2026-11-18').category, 'invalid');
  }
  assert.equal(check('2000-01-01', 'bad').category, 'invalid');
});
test('leap day boundary uses conservative March 1 convention', () => {
  assert.equal(check('2008-02-29', '2026-02-28').category, 'adult_screen_not_passed');
  assert.equal(check('2008-02-29', '2026-03-01').category, 'self_reported_adult_unverified');
});
test('never returns raw birthdate, age, ID, or verified status', () => {
  const output = check('2000-04-05', '2026-11-18');
  assert.deepEqual(Object.keys(output).sort(), ['category', 'requiresManualVerification']);
  assert.ok(!JSON.stringify(output).includes('2000-04-05'));
  assert.notEqual(output.category, 'adult_verified');
});
