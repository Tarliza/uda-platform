# UDA Works W1 — service catalogue and discovery acceptance

**Date:** 30 November 2026  
**Scope:** W1: discovery and service definition, *not* client-intake activation or production service delivery.

## Implemented in this release candidate

- Public Works page gives distinct proposed service types, first focus, exclusions and transparent readiness statements.
- Detailed mobile-first website discovery worksheet from earlier PR #32, exporting locally to a `.txt` file without server submissions, analytics or contact capture.
- Existing general digital project brief remains available independently and remains local-only.
- Proposed enquiry response, requirements questions, client ownership, scoping, change control, QA, handover and privacy safeguards documented in `uda-works-website-client-playbook.md`.
- Browser acceptance tests cover no-hype service messaging, the four service categories, narrow phones, no unapproved form POST and local-only download.
- No personal data storage, commercial commitments, customer accounts, payment processing or migrations.

## Founder operating decisions required before W2 and any live service intake

The following cannot be silently invented or marked approved by code changes.

- [ ] **Which first services?** Proposed: business information websites, portfolios and organisation sites. Website maintenance only after capability review. Stores/payments/booking integrations discovery-only.
- [ ] **Accountable contact & response owner:** Confirm a staffed UDA Works address/channel, who responds and the expected response window; do not publish an unstaffed contact.
- [ ] **Pricing and quotation policy:** Confirm hourly/fixed-scope approach, quotation approval, change requests, milestones, third-party domain/hosting costs, refund/cancellation conditions and invoice issuer. No unapproved pricing shown.
- [ ] **Delivery capacity:** Name qualified technical supervisor, QA reviewer and handover/support owner; decide how many simultaneous client projects can be accepted.
- [ ] **Legal/privacy operating basis:** Agree the actual trading party, data controller, retention/deletion responsibilities, privacy notice, consent and secure lead records, lawful payments and tax/invoice responsibilities as applicable in South Africa.
- [ ] **Portfolio/claims approval:** Only show genuine work and authorized references; no fabricated customers or testimonials.

## W1 acceptance checks

- [ ] CI passes on exact reviewed head: `npm run lint`, `npm run typecheck`, `npm run build`, Playwright suite including W1 browser checks.
- [ ] Founder visually accepts service description and classifications on 320px phone and desktop, checks wording and confirms no false operational promises.
- [ ] Founder tries a fictional discovery brief, downloads it locally, opens the text, verifies it contains requested details and no data was submitted.
- [ ] Keep page as pre-enquiry planning until secure W2 backend and privacy approvals. **No public intake activation.**

**Completion definition:** W1 software and draft operational playbook are ready when CI and browser checks pass; founder approval of actual service, contact and commercial arrangements is separate and required before claiming *operational* W1 complete. W2 is secure server-side enquiry intake and staff queue.

**Supersession note:** This branch is cut from current `main` and carries the W1 worksheet and tests from older draft PR #32. Do not merge both PRs without checking duplicate files/conflicts. PR #34 has separate later-phase lifecycle and opportunity selection foundations.
