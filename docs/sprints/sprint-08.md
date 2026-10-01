# Sprint 08 — Expenses & Reimbursements

**Branch:** `sprint-08/expenses` · **Size:** M/L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** The reinforcement sprint. Nearly every pattern already exists (Approval, Money, audit, uploads, queues) — the lesson is *recognizing and reusing them*. This PR uses a special format: **junior-first commits followed by senior-review refactor commits**, showing before/after on three deliberately mediocre implementations.

---

## Phase A — Setup

Issues:
1. `ExpenseReport + ExpenseItem with receipt uploads`
2. `S3-compatible storage: swap the StorageService adapter (MinIO local)`
3. `Approval reuse + policy caps (flag, don't block)`
4. `Approved expenses flow onto next payroll run (event bus)`
5. `UI: submission form, approval inbox extension, report detail`

## Phase B — Commit sequence (the dialogue format)

Three features are each built twice: a plausible junior version, then a senior refactor. Commit messages carry the dialogue.

| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(db): ExpenseReport, ExpenseItem models` | statuses DRAFT → SUBMITTED → APPROVED/REJECTED → REIMBURSED; money as minor units from day one |
| 2 | `feat(api): S3-compatible storage adapter (MinIO in docker-compose)` | implements the S4 interface; **zero call sites change** — the payoff commit |
| 3 | `feat(api): signed URLs for receipt access` | expiring, org-checked before signing |
| 4 | `feat(api): expense submission — [junior version]` | works, but: validation in the route handler, N+1 loading items, approval logic inlined |
| 5 | `refactor(api): expense submission — senior review pass` | schema to `shared`, single query with include, reuses S6 Approval; commit body is written as review feedback, point by point |
| 6 | `feat(api): receipt thumbnails — [junior version]` | sharp runs inline in the upload request |
| 7 | `refactor(api): thumbnails to BullMQ job + EXIF stripping` | body explains: upload latency, memory spikes, and the privacy leak (GPS EXIF) the junior version shipped |
| 8 | `feat(api): policy caps per category — flag violations for review` | flag-not-block product decision documented |
| 9 | `feat(api): in-process event bus + expense.approved event` | typed events registry; ADR-0008 discusses outbox pattern honestly: what we're NOT doing yet and the failure window that leaves |
| 10 | `feat(api): payroll listener — approved expenses become reimbursement line items on next run` | cross-domain integration via event, not import |
| 11 | `feat(web): multi-item expense form with per-line receipt upload — [junior version]` | one giant component, prop drilling, refetch-everything on change |
| 12 | `refactor(web): decompose form, colocate state, targeted invalidation` | body = the senior review checklist applied |
| 13 | `feat(web): approval inbox extended + expense report detail` | S6 inbox generalizes — Approval model payoff |
| 14 | `test(api): cross-domain — approve expense → appears on next payroll run` | |
| 15 | `test(api): signed-URL authz — other org's user gets 403 even with the URL` | |
| 16 | `test(e2e): submit → approve → visible on payslip` | |
| 17 | `docs: ADR-0008 in-process events now, outbox later (with trigger)` | |
| 18 | `docs: curriculum note sprint 08 — includes the before/after diff walkthroughs` | |

## Phase C — Draft PR

"How to review": **read the pairs (4→5, 6→7, 11→12) as diffs against each other**, not against main. PR body links each pair with a one-line summary of what the "review" caught. This is the sprint where the learner practices *seeing* the difference.

## Phase D — Teaching comments (~15)

Key placements:
- commit 2 diff — 🎯 the whole comment: "Interface-first in S4 cost 20 minutes; this swap touched zero call sites. This is what that bought."
- each junior/senior pair — 🔍 review-lens comments placed on the *junior* commits phrased as actual review feedback, so the learner sees where a reviewer's eye lands *before* reading the fix
- EXIF stripping — ⚠️ receipts carry GPS coordinates; privacy is a code-review concern
- signed URLs — 📘 capability URLs; expiry as blast-radius control; why authz happens before signing, not at fetch
- event bus — 📘 events decouple domains: payroll doesn't import expenses; ⚠️ in-process events die with the process — the ADR names the failure window and the outbox trigger
- flag-not-block — 📘 product judgment in code: policy violations are review signals, not walls

## Phase E — Planted debate

**Thread: "Should the payroll listener write reimbursement items immediately, or at run-creation time?"**
- Immediately: simple, but the "next run" may not exist yet; orphaned pending items.
- At run creation: payroll pulls approved-unreimbursed expenses when a run is created — one query, naturally idempotent, self-healing.
- **Resolution:** pull at run creation. Lesson: prefer *pull-based reconciliation* over push-based bookkeeping when the consumer controls the moment of truth.

## Phase F/G — Finalize

- Squash: `feat(sprint-08): expenses & reimbursements (closes #…)`
- Deferred issues: OCR receipt parsing; mileage rates; multi-currency expense conversion display.
- Flaw ledger: harvest check — the S3 swap closed the S4 storage interface arc. **In-process event bus is itself a tracked flaw → harvested S11 (formalized events) and discussed again in S15 (durability).**

**Recap "one big idea":** senior engineers mostly *recognize* — the second time you need something, you should feel the pattern you already have.
