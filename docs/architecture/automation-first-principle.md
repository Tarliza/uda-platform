# UDA automation-first design principle

**Status:** Product/design direction approved by UDA owner on 18 November 2026. This is an engineering preference, **not** permission to bypass safeguarding, create privileges, collect real identity data, incur expenses, or activate/deploy real user flows.

## Objective

**Automate repetitive, deterministic and auditable work first; reserve human effort for the decisions software cannot reliably or safely make.** Prefer simple code and already-available free-tier services over paid products. No new subscriptions, paid APIs, upgrade plans, or trials with potential charges without explicit owner approval. Review paid services no earlier than 2028 only if the owner decides and a budget exists; that is not an automatic milestone.

## How to apply to every future UDA feature

During requirements and design, explicitly classify each step:

| Classification | Typical tasks | Safeguard |
|---|---|---|
| Fully automate (low-risk, deterministic) | Validation, calculations, deduplication signals, form status, routing, reminders when lawful, formatting, progress summaries | Unit tests, access control, idempotence, cost and logging review |
| Automate to support an authorized reviewer | Preparing a restricted case summary, queuing exceptions, tracking required approvals, recording immutable decision events | Human has real authority; minimum necessary private data; MFA/audit as required |
| Human decision required | Actual identity verification without a trusted source, safeguarding judgment, privileged membership approval, investigation, disputed applications | Do not use a model, unverified DOB, or self-reported metadata as authority |
| Block until policy approved | Minor onboarding/consent, storing identity documents, reinstatement and cross-role access, unapproved retention | Default pending/deny; no feature flags that silently enable real users |

## Automation evaluation checklist for new work

1. What repetitive steps can the app calculate or validate without personally sensitive data?
2. Can one automated action replace manual handoffs without creating new privacy or security risks?
3. Can it use existing free infrastructure with usage ceilings and without enabling billing?
4. What exception or uncertainty requires a human, and how will the app present only necessary data?
5. Are actor permissions checked against fresh server/database authority, not editable metadata?
6. Does the flow have tests for invalid input, retries, duplicate events, race conditions, revocation and privacy leakage?
7. Does an automated output clearly distinguish **self-reported**, **calculated**, **verified**, and **approved**?
8. What must remain disabled until legal/safeguarding requirements are approved?

## A2 worked example: DOB screening

- **Automatic:** offline pure function in `scripts/activation/age-screening.mjs` validates a synthetic YYYY-MM-DD DOB and computes a claimed adult screen using a supplied check date. It outputs only a screening category and manual-review indicator. Tests cover invalid/future dates, the 18th birthday and the conservative 29 February convention.
- **Not automatic:** authenticity of DOB, document ownership, adult verification, guardian authorization, approval authority or activation.
- **Not live:** no public registration, DOB form or endpoint, identity storage, new SQL or role grant. A2-E0 retention decisions and the A3–A8 safeguards remain open.
- **Before deployment:** validate legal interpretation of leap-day birthday rules and trusted Africa/Johannesburg date source; enforce a private, non-logging request path and review data handling/retention.

## Examples to evaluate later (not authorized implementations)

- **UDA Learn:** automate lesson progress calculations and mentor task queues; require explicitly scoped access to learner data.
- **UDA Connect:** automate cohort enrollment checks and activity summaries; restrict facilitator views to assigned cohorts.
- **UDA Works:** automate task status and project workflow checks; preserve reviewed assignment decisions and private client information.
- **Safety/operations:** automate anomaly flags, audit-event generation and approval-request status changes; keep human safeguarding, suspension and appeal decisions in authorized workflows.

**Never assume privileged actors, child eligibility, retention schedules, payment budgets or public-launch approval.**
