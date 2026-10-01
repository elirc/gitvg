# Sprint 10 — Compliance, Documents & Email Notifications

**Branch:** `sprint-10/compliance-email` · **Size:** M/L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** Features that run when nobody's looking: compliance checklists per country, document-expiry scanning on a schedule, real email infrastructure retrofitted into five existing flows, feature flags for dark shipping, and the first internal-ops surface.

---

## Phase A — Setup

Issues:
1. `ComplianceChecklist/Item per worker from country rules; Ops review flow`
2. `Document expiry tracking + daily scan (30/14/3-day thresholds)`
3. `EmailService: provider adapter, React Email templates, queued sends, EmailLog`
4. `Retrofit emails into invites, offers, time-off decisions, payslip-ready, expiry warnings`
5. `DB-backed feature flags; compliance ships dark`
6. `Meridian Ops internal admin area`

## Phase B — Commit sequence

| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(api): migrate S6 accrual cron → BullMQ repeatable job with catch-up` | **harvests the S6 flaw** — commit body quotes the flaw-ledger entry and explains missed-run catch-up |
| 2 | `feat(db): ComplianceChecklist, ComplianceItem + country compliance rules data` | visa requirements, contract-type constraints, mandatory benefits |
| 3 | `feat(api): checklist generation on hire + OPS role and review endpoints` | new internal role: MERIDIAN_OPS — org-scoping rules differ (cross-org read); teaching comment flags the authz nuance |
| 4 | `feat(api): document expiresAt + daily expiry scan job` | thresholds emit `document.expiring` events; once-per-threshold guarantee via sent-marker table |
| 5 | `feat(api): EmailService — adapter interface, dev transport (mailpit), prod transport (Resend-compatible)` | all sends go through a BullMQ queue with retries; every send logged to EmailLog |
| 6 | `feat(email): React Email templates — base layout + invite template` | templates as code, previewable |
| 7 | `refactor(api): invite flow (S2) sends real email` | the console.log finally dies — links the S2 teaching comment |
| 8 | `refactor(api): offer-sent (S4), time-off decision (S6), payslip-ready (S7) emails` | one commit per flow is tempting; grouped because the pattern is identical — commit body explains the judgment call |
| 9 | `feat(api): expiry-warning emails from document.expiring events` | |
| 10 | `feat(api): feature-flag service — DB-backed, per-org, cached in-process` | `flags.isEnabled(orgId, 'compliance')` |
| 11 | `feat(api): gate compliance module behind flag` | API returns 404 (not 403) when dark; teaching comment on non-disclosure |
| 12 | `feat(web): compliance UI (flag-gated) — worker compliance tab, Ops review queue` | |
| 13 | `feat(web): Ops admin area shell — internal navigation, org switcher` | |
| 14 | `test(api): time-travel tests — fake timers prove each threshold fires exactly once` | |
| 15 | `test(api): flag off = zero API surface; flag on per-org honored` | |
| 16 | `test(e2e): expiring doc → ops sees it → email visible in mailpit API` | E2E asserts against mailpit's REST API — testing email end-to-end |
| 17 | `docs: ADR-0010 feature flags & trunk-based delivery; curriculum note` | |

## Phase C — Draft PR

"How to review": commit 1 first (flaw harvest — read the ledger entry it quotes) → EmailService (5) → one retrofit (7) in detail, skim 8–9 → flags (10–11) → compliance domain → tests.
PR body's Context section explains *why email is a sprint-10 problem, not a sprint-2 problem* (infrastructure lands when the third consumer appears).

## Phase D — Teaching comments (~15)

Key placements:
- catch-up logic — 📘 cron semantics: a schedule is a *promise about state*, not a promise to fire; reconcile on boot
- sent-marker table — 🔗 same idempotency shape as S7; notifications must not double-send on retry
- MERIDIAN_OPS authz — ⚠️ the multi-tenant rule bends for internal roles: explicit allowlist of cross-org reads, each audited
- EmailService queue — 📘 email is IO to an unreliable third party — of course it's queued and retried; EmailLog is the paper trail support will ask for
- dev transport / mailpit — 📘 never send real email from dev; how to make email testable
- retrofit commits — 🔍 review-lens: retrofitting a cross-cutting concern — find every call site by grepping for the seam you left (console.log invite), not by memory
- 404-when-dark — 📘 flags hide existence; 403 leaks it
- in-process flag cache — ⚠️ staleness window named explicitly (60s); acceptable here, and *why* it wouldn't be for a kill switch

## Phase E — Planted debate

**Thread: "Feature flags: DB table vs LaunchDarkly-style SaaS vs env vars?"**
- Env vars: free, but per-deploy granularity and no per-org targeting.
- SaaS: powerful, another vendor + client SDK complexity.
- DB table: per-org targeting, one query, we own it; no percentage rollouts (we don't need them yet).
- **Resolution:** DB table with a written upgrade trigger (percentage rollouts or non-eng flag toggling → adopt a service). → ADR-0010.

## Phase F/G — Finalize

- Squash: `feat(sprint-10): compliance, document expiry, email infra, flags (closes #…)`
- Deferred issues: benefits catalog; compliance report export; email unsubscribe preferences (→ S11 preferences page).
- Flaw ledger: **S6 cron flaw harvested (commit 1) — mark closed.**

**Recap "one big idea":** scheduled systems must be reconciling and idempotent — assume every tick can be missed or doubled.
