# UDA Learn end-to-end journey prototype

**Status:** a working fictional UI for internal product acceptance, not a live account or assessment system.

Route: `/demo/learning-workspace` (no-index). The demo has three fictional learning projects, learner and mentor views, start, submission, mentor feedback, revision/resubmission, accepted-in-simulation status and an activity history. Testers can reset the fictional state.

## Safety and separation
- Demo roles are **UI view switches only**, never permissions or verified mentor status.
- Stores only typed fictional practice descriptions in `sessionStorage` for the tab; no network submission or Supabase activity. Do not enter private information. Closing the tab normally clears the state.
- A project marked accepted in the demonstration grants **no real competency**, certificate, account privileges or learner record.
- The code is in a dedicated demo route; it does not alter the teammate's frontend work, member login, real account status or protected database tables.
- Real under-18 mentorship still requires approved supervised interactions, access control, safeguarding, age/guardian rules and moderation.

## Acceptance journey
1. Open the demonstration, choose a learning pathway and start its fictional project.
2. Enter an invented project summary and submit.
3. Switch to fictional mentor review, begin review and request changes with feedback.
4. Return as learner; read feedback, revise and resubmit.
5. Switch to fictional mentor again and accept the practice project.
6. Check the audit history; reload to demonstrate tab-limited state; reset.
7. Repeat with another pathway and verify projects are isolated. Test on a 320px screen and verify no network mutation calls.

## Real-launch integration remaining
- Actual sign-in, eligibility and account activation according to reviewed policies.
- Server-side course enrollment/progress and submission endpoints using transactional ownership, idempotency and audit proofs.
- Secure evidence upload and review assignment with no unsolicited adult–minor direct messages.
- Actual mentor feedback access, independent competency review, strict JWT/RLS authorization and negative tests.
- Persistence across devices and real feedback notifications only after explicit policy, technical and privacy approvals.

**Passing the demo does not satisfy full production-readiness.** It allows the project owner to give specific workflow feedback while those backend gates are implemented.
