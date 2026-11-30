# UDA public website launch — zero-spend scope freeze (30 Nov 2026)

## Scope approved for public launch review

This candidate deliberately starts from `main`, NOT the stacked UDA Works experimental PRs #40–#45. The approved public footprint is Home, About, Learn, Connect, Works (information and local-only downloadable project brief), and Get Involved. Public reading of the existing beginner courses does not require registration or payment.

**Zero-spend limit:** do not buy domains, enable paid infrastructure, upgrade Vercel or Supabase, add merchant billing, create hosted resources, or enable paid API services. Stay within currently available free-tier quotas; STOP and request explicit approval if any action may incur cost. No new production data collection.

## Launch exclusion gates

- No learner, mentor, client or staff accounts activated as part of this public-only launch.
- No Supabase hosted migration, private storage/ClamAV activation, payment keys, webhook, checkout, refund, or invoice issuance.
- No merge or deployment of protected Works draft stack; retain all private Works flags and W6 NO_GO.
- Do not suggest UDA Connect membership or Works paid services are open. The public pages must truthfully state planned services and safeguarding limits.

## Release checks required before public promotion

1. Confirm protected GitHub PR status and exact main/launch SHA; verify no unfinished private Works changes introduced.
2. Run `npm ci --no-audit --no-fund`, `npm run typecheck`, `npm run lint`, `npm run build`, targeted public route / 320px mobile / accessibility / offline tests.
3. Inspect the actual Vercel preview and confirm main routes, static learning downloads, mobile navigation and all public links. Preview READY is not equivalent to an accepted public launch.
4. Check deployment's public/private route behavior: public reading works; unfinished /works client/staff APIs remain disabled/unauthorized; no credentials or registration forms exposed.
5. Obtain owner confirmation of launch copy and independent review for the **exact** release commit. Promote only an approved public-only commit with no charge.
6. Revisit account-based UDA Learn, Connect operations, private UDA Works and Paystack later in their separate protected delivery track.

## Verified at creation

- Existing `main` public pages contain six public sections and clearly disclose the limits of planned services.
- Vercel project `uda-platform` exists and a recent branch preview showed READY, but project reports `live: false`. This is NOT evidence that the public website is released.
- User successfully ran 14-schema isolated LOCAL Supabase Auth/RLS smoke tests on the Works experiment. Those results do not constitute public-site launch verification and are not required to expose the public brochure/course pages.

**Decision: public-only launch CANDIDATE; no automatic merge or production deployment. R0 additional spend.**

## Integration checkpoint (30 Nov 2026)

- Public-only W1 PR #35 merged into `main` as `97302330562a01826801b42c150ac66b8a6bdb79` following successful exact-head GitHub CI. The public service catalogue and local downloadable website worksheet are now part of the main source branch.
- The launch smoke suite deliberately accepts the added W1 statement that no client contact information is collected. It tests the absence of HTML form submission actions instead of forbidding privacy reassurance text.
- Vercel has subsequently reported a build-rate-limit status with an offered paid upgrade. **Do not upgrade**; production deployment status must be independently confirmed on the final main commit. The GitHub merge alone is not a successful live deployment.
