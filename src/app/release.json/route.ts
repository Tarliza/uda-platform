export const dynamic = "force-dynamic";

/**
 * Release provenance. Lets the owner prove which Git commit is actually serving traffic.
 * `commit` is "unknown" for deployments that did not come from the Git integration (for example
 * a CLI deploy), which must not be accepted as an approved release. Contains no secrets or user data.
 */
export function GET() {
  const body = {
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? "unknown",
    ref: process.env.VERCEL_GIT_COMMIT_REF ?? "unknown",
    environment: process.env.VERCEL_ENV ?? "unknown",
  };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
