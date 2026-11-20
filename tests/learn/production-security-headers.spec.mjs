import { test, expect } from "@playwright/test";

const publicPages = ["/","/about","/learn","/connect","/works","/get-involved"];
for (const path of [...publicPages, "/sign-in"]) {
  test("security response headers on "+path, async ({request})=>{
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    const headers=response.headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["permissions-policy"]).toContain("microphone=()");
    expect(headers["permissions-policy"]).toContain("geolocation=()");
    expect(headers["x-permitted-cross-domain-policies"]).toBe("none");
    expect(headers["x-powered-by"]).toBeUndefined();
  });
}
test("account sign-in never caches and is not indexed",async({request})=>{
  const res=await request.get("/sign-in");
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(res.headers()["x-robots-tag"]).toContain("noindex");
  expect(res.headers()["x-robots-tag"]).toContain("noarchive");
});
test("protected member endpoint remains no-store even before user authentication",async({request})=>{
  const res=await request.get("/member",{maxRedirects:0});
  // Auth may redirect or deliberately fail closed when no test credentials
  // are supplied. In all cases never allow caching or indexing.
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(res.headers()["x-robots-tag"]).toContain("noindex");
});
test("static offline course downloads keep stricter dedicated CSP and content type",async({request})=>{
  const res=await request.get("/learn/web-development/course/offline");
  expect(res.status()).toBe(200);
  const h=res.headers();
  expect(h["content-disposition"]).toContain("attachment");
  expect(h["content-security-policy"]).toContain("default-src 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("DENY");
});
