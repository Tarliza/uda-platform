import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";

// Automated WCAG 2.x A/AA scan of every public and account-adjacent page that renders without a session.
// Automated tools find roughly a third of accessibility problems; this does NOT replace the
// manual screen-reader and keyboard checks listed in docs/release/uda-learn-activation-runbook.md.
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name.includes("no-js"), "axe-core needs JavaScript; this project covers the no-JS rendering in the other specs");
});

const pages = [
  "/", "/about", "/learn", "/connect", "/works", "/get-involved", "/privacy",
  "/learn/web-development/guide", "/learn/web-development/course", "/learn/web-development/course/html-content",
  "/verify", "/verify?code=UDA-C-0123456789ABCDEF", "/verify?code=bad", "/sign-in", "/sign-in/forgot", "/not-a-page",
];

for (const path of pages) {
  test(`no WCAG A/AA violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
    expect(summary, `Accessibility violations on ${path}`).toEqual([]);
  });
}

test("every URL in the sitemap passes WCAG A/AA (so no real page is silently skipped)", async ({ page, request }) => {
  test.setTimeout(240_000);
  const xml = await (await request.get("/sitemap.xml")).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(paths.length, "sitemap should list the public pages").toBeGreaterThanOrEqual(20);
  const problems = [];
  for (const path of paths) {
    const res = await page.goto(path);
    expect(res?.status(), `${path} must exist (not a 404 hiding a bad slug)`).toBe(200);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    for (const v of results.violations) problems.push(`${path}: ${v.id} (${v.impact})`);
  }
  expect(problems).toEqual([]);
});
