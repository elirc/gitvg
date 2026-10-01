# Sprint 04 — Hiring & Onboarding Flow

**Branch:** `sprint-04/hiring-onboarding` · **Size:** L/XL · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** The product's heart: multi-step hire wizard, an explicit worker-lifecycle state machine, contract generation, document upload behind a storage interface, and the first two-persona flow (HR hires; the worker logs in and onboards themself).

---

## Phase A — Setup

Issues:
1. `Hire wizard: role/country → compensation estimate → details → review & send offer`
2. `Worker lifecycle state machine with validated transitions`
3. `Contract generation from templates`
4. `Document model + secure file upload (StorageService interface)`
5. `Country-driven onboarding checklist; worker self-serve onboarding view`

## Phase B — Commit sequence

| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(db): worker lifecycle status enum + Document + ChecklistItem models` | DRAFT → OFFER_SENT → CONTRACT_SIGNED → ONBOARDING → ACTIVE (+ OFFBOARDING/TERMINATED reserved) |
| 2 | `feat(api): transitionWorker service — explicit transition map` | single entry point for ALL status changes; invalid transition → 409; every transition audited |
| 3 | `refactor(api): route all existing status writes through transitionWorker` | removes the direct status update from sprint-03 PATCH — commit body explains why |
| 4 | `feat(db): country reference data v2 — cost multipliers, required-document lists` | |
| 5 | `feat(api): employment cost estimate endpoint` | salary × country multiplier; pure function + thin route |
| 6 | `feat(shared): hire-wizard step schemas (one zod schema per step)` | |
| 7 | `feat(api): hire draft endpoints — save/resume wizard state server-side` | draft persistence: refresh-proof wizard |
| 8 | `feat(web): hire wizard shell — stepper, per-step validation, draft resume` | |
| 9 | `feat(web): wizard steps 1–4` | role/country → compensation (live estimate) → personal details → review & send |
| 10 | `feat(api): send offer — transition to OFFER_SENT + invite the worker` | reuses sprint-02 invite flow with EMPLOYEE role |
| 11 | `feat(api): StorageService interface + local-disk adapter` | 🔗 swapped for S3 in sprint 8 — interface-first on purpose |
| 12 | `feat(api): document upload — MIME sniffing, size limits, safe filenames` | |
| 13 | `feat(api): contract generation — handlebars template → HTML Document` | per employment type; stored via StorageService |
| 14 | `feat(api): onboarding checklist auto-generated from country rules` | required items gate the ONBOARDING → ACTIVE transition |
| 15 | `feat(web): worker-facing onboarding page — checklist, doc upload, contract view` | "sign" is a stub button that fires CONTRACT_SIGNED |
| 16 | `feat(web): HR view — worker status timeline + pending-onboarding list` | |
| 17 | `test(api): transition-map table test — every (state, event) pair` | |
| 18 | `test(api): upload security — wrong MIME, oversize, path-traversal filename` | |
| 19 | `test(e2e): full hire → worker login → upload → checklist → ACTIVE` | the flagship E2E |
| 20 | `docs: curriculum note sprint 04` | |

## Phase C — Draft PR

"How to review" order: the transition map (commit 2) **first** — it's the sprint's thesis → refactor commit 3 → wizard schemas → wizard UI → StorageService → uploads → checklist → E2E.
PR body includes a **Mermaid state diagram** of the lifecycle.

## Phase D — Teaching comments (~18)

Key placements:
- transition map — 📘 why "just update the status column" breeds impossible states; state machines as documentation
- commit-3 refactor — 🔍 review-lens: closing the side door; one write path or the machine is fiction
- 409 on invalid transition — 📘 status-code semantics: conflict with current state, not a validation error
- per-step zod schemas — 📘 validate the step on submit, the whole on send; partial drafts are legal
- server-side draft — ⚠️ localStorage drafts die across devices; drafts are data
- cost estimate pure function — 🔍 business math with zero IO = trivially testable; pattern returns in S6/S7
- StorageService interface — 📘 ports & adapters in one file; the S8 swap will touch zero call sites
- MIME sniffing — ⚠️ never trust `Content-Type` or filenames; magic bytes; the path-traversal test
- checklist gating — 🔗 the transition map consults checklist completion — guards can query
- two-persona view split — 📘 same rows, different projections; authz shapes the query, not the template
- stub sign button — 🔗 honest stubs: labeled in UI copy, linked to a deferred issue

## Phase E — Planted debate

**Thread: "XState vs hand-rolled transition map?"**
- XState: visualizable, battle-tested, guards/actions built in.
- Hand-rolled: ~40 lines, zero deps, the team learns the concept not the library.
- **Resolution:** hand-rolled now; written trigger for adopting a library ("parallel states or history states appear"). The reasoning — *libraries earn their keep at a complexity threshold, and teaching repos should hit the concept first* — is the thread's real payload.

## Phase F/G — Finalize

- Squash: `feat(sprint-04): hiring wizard + lifecycle state machine + onboarding (closes #…)`
- Deferred issues: real e-signature flow; offboarding flow (OFFBOARDING/TERMINATED states are reserved but unwired); wizard analytics.
- Flaw ledger: **contract HTML template does no output escaping review beyond handlebars defaults → revisit in S13 security audit** (minor, logged).

**Recap "one big idea":** model workflows as explicit machines with one write path — every status bug you'll ever meet is a side door.
