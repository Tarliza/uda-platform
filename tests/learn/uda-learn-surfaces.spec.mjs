import { test, expect } from "@playwright/test";

// These run against the production build with NO Supabase configuration, so they prove the new
// account, staff and certificate surfaces fail closed and leak nothing when auth is unavailable.

test("certificate verification form rejects malformed codes without calling anything", async ({ page }) => {
  await page.goto("/verify");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Verify a UDA certificate");
  await page.goto("/verify?code=not-a-code");
  await expect(page.locator("main").getByRole("alert")).toContainText("does not look like a UDA certificate code");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("a well-formed code never reveals personal data and degrades gracefully", async ({ page }) => {
  await page.goto("/verify?code=UDA-C-0123456789ABCDEF");
  const status = page.getByRole("status");
  await expect(status).toContainText(/temporarily unavailable|No certificate was found/);
  const body = await page.locator("main").innerText();
  expect(body).not.toMatch(/@|legal name|date of birth/i);
});

test("verification honours the stated accreditation boundary", async ({ page }) => {
  await page.goto("/verify");
  await expect(page.locator("main")).toContainText("not accredited qualifications");
});

test("staff and certificate areas are not reachable without a session", async ({ page }) => {
  for (const path of ["/staff", "/staff/mfa", "/member/certificates"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/sign-in/);
  }
});

test("certificate PDF endpoint rejects bad codes and anonymous callers", async ({ request }) => {
  expect((await request.get("/member/certificates/lowercase-code/pdf")).status()).toBe(404);
  expect((await request.get("/member/certificates/UDA-C-0123456789ABCDEF/pdf")).status()).toBeGreaterThanOrEqual(401);
  const res = await request.get("/member/certificates/UDA-C-0123456789ABCDEF/pdf");
  expect(res.headers()["cache-control"]).toContain("no-store");
});

test("password reset is available and never reveals whether an account exists", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes("no-js"), "Sign-in and reset are interactive forms that need JavaScript");
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page).toHaveURL(/\/sign-in\/forgot/);
  await page.getByLabel("Email").fill("nobody-at-all@example.test");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("If an account exists for that email address");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("auth callback cannot be used as an open redirect", async ({ request }) => {
  for (const url of ["/auth/callback", "/auth/callback?code=x&next=https://evil.example", "/auth/callback?code=x&next=//evil.example", "/auth/callback?code=" + "a".repeat(600)]) {
    const res = await request.get(url, { maxRedirects: 0 });
    expect(res.status(), url).toBe(307);
    const location = res.headers()["location"] ?? "";
    expect(location, url).toMatch(/\/sign-in\?link=invalid$/);
    expect(location).not.toContain("evil");
  }
});

test("update-password page requires the emailed link session", async ({ page }) => {
  await page.goto("/auth/update-password");
  await expect(page).toHaveURL(/\/sign-in\?link=invalid/);
  await expect(page.locator("main").getByRole("alert")).toContainText("invalid or has expired");
});

test("robots.txt hides staff, verification and account routes", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  for (const p of ["/member", "/staff", "/verify", "/sign-in"]) expect(body).toContain("Disallow: " + p);
});

test("public site is unchanged: sign-up remains closed", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.locator("main")).toContainText("New account creation is not available yet");
  await expect(page.getByRole("link", { name: /sign up|register|create account/i })).toHaveCount(0);
});

test("release.json exposes provenance without secrets", async ({ request }) => {
  const res = await request.get("/release.json");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  const body = await res.json();
  expect(Object.keys(body).sort()).toEqual(["commit", "environment", "ref"]);
  expect(JSON.stringify(body)).not.toMatch(/key|secret|token|password/i);
});
