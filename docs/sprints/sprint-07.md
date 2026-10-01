# Sprint 07 — Payroll Engine v1

**Branch:** `sprint-07/payroll-engine` · **Size:** XL (flagship) · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** The crucible sprint: money as integer minor units (with a real data migration of sprint-3 salary fields), BullMQ background jobs with idempotency, a payroll-run state machine, payslips, multi-currency, and immutable financial records.

---

## Phase A — Setup

Issues:
1. `Money discipline: minor-units Money type + migrate existing salary fields`
2. `PayCycle / PayrollRun / PayrollEntry with run state machine`
3. `BullMQ + Redis: payroll calculation as an idempotent queued job`
4. `Payslips (HTML) + employee self-serve view`
5. `Multi-currency: ExchangeRate table + org base-currency reporting`
6. `Adjustments (bonus/deduction) + run immutability`

## Phase B — Commit sequence

Ordered in three acts. The **migration act comes first** — money correctness precedes features built on it.

### Act 1 — Money (commits 1–5)
| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(shared): Money type — integer minor units + currency, typed arithmetic` | add/subtract/allocate; construction from decimal strings only |
| 2 | `chore(lint): ban float arithmetic on money fields (custom eslint rule)` | |
| 3 | `feat(db): expand — add salaryMinor + currency columns alongside old float` | **expand** step of expand/backfill/contract |
| 4 | `feat(db): backfill script — float salaries → minor units, verified` | idempotent, batched, logs discrepancies; commit body documents the two rows that needed manual review (staged in seed) |
| 5 | `feat(db): contract — drop float salary column; all reads on salaryMinor` | three commits = the live-migration pattern, visible in history |

### Act 2 — Engine (commits 6–13)
| # | Commit | Contents / notes |
|---|--------|------------------|
| 6 | `feat(db): PayCycle, PayrollRun, PayrollEntry, ExchangeRate models` | run status: DRAFT → CALCULATING → REVIEW → APPROVED → PROCESSING → COMPLETED/FAILED — reuses S4 transition-map pattern |
| 7 | `feat(shared): pure payroll math — gross→deductions→net per country rules` | per-country % rules from reference data; banker's rounding utility |
| 8 | `test(shared): golden-file payroll tests — fixture workers → exact outputs` | one golden file per country |
| 9 | `feat(api): BullMQ + Redis wiring — queue module, worker process, docker-compose redis` | separate worker entrypoint; graceful shutdown stub |
| 10 | `feat(api): calculation job — per-worker entries, progress, retries+backoff` | **[fix-later-in-PR]** v1 has no idempotency key — re-run duplicates entries |
| 11 | `test(api): kill-and-rerun test — duplicate entries, FAILS` | simulates worker crash mid-run |
| 12 | `fix(api): idempotency — unique (runId, workerId) + upsert semantics` | re-run now converges; test green; commit body compares alternatives |
| 13 | `feat(api): run lifecycle routes — create, review, approve, process (simulated pay)` | COMPLETED runs frozen; mutations on frozen runs → 409 |

### Act 3 — Product surface (commits 14–20)
| # | Commit | Contents / notes |
|---|--------|------------------|
| 14 | `feat(api): adjustments — bonus/deduction line items during REVIEW` | |
| 15 | `feat(api): corrections policy — compensating entries in next run` | no edits to history, ever; accounting mindset |
| 16 | `feat(api): payslip generation + employee payslip endpoints` | HTML now; PDF in S9 |
| 17 | `feat(web): HR payroll — cycle setup, run board (status machine UI), entry review with adjustments` | |
| 18 | `feat(web): employee payslip list + detail` | |
| 19 | `feat(api): org base-currency conversion via dated ExchangeRate table` | static seeded rates; live-rate adapter interface stubbed |
| 20 | `test(e2e): create run → review → approve → employee sees payslip` | |

Plus: `docs: ADR-0006 money as integer minor units`, `docs: ADR-0007 queue architecture & idempotency`, curriculum note.

## Phase C — Draft PR

"How to review": Act order. PR body opens with **"Read Act 1 before anything else"** and includes the run-state Mermaid diagram plus a worked example: one employee, one month, every intermediate number shown.

## Phase D — Teaching comments (~24, the densest sprint)

Highlights:
- Money type — 📘 `0.1 + 0.2 !== 0.3`; why minor units beat Decimal libraries here; the allocate() remainder-distribution method
- banker's rounding — ⚠️ planted-then-fixed inside commit 7's tests: sum of rounded ≠ rounded sum; how allocate() solves payroll splits
- expand/backfill/contract — 📘 the only safe way to change a column under traffic; each commit annotated as its step
- eslint money rule — 🔍 review-lens: make the wrong thing unrepresentable, then unwritable
- queue worker separation — 📘 web process vs worker process; why payroll math never runs in a request handler
- retries + backoff — ⚠️ retries without idempotency = duplication machine; read commits 10→12 as a story
- unique-constraint idempotency — 📘 the DB as the arbiter; vs Redis locks vs check-then-insert (races)
- frozen runs — 📘 immutability of financial records; compensating entries; why auditors care
- ExchangeRate dated rows — 🔗 same temporal-modeling lesson as S3 salary debate
- golden files — 📘 when exact-output tests beat assertions; how to update them honestly

## Phase E — Planted debates (two)

1. **"Idempotency: unique constraint vs check-then-insert vs Redis lock?"** → constraint; check-then-insert races, locks add infra and still need the constraint as backstop.
2. **"Why not a Decimal library instead of integer minor units?"** → minor units: currencies are *defined* in minor units; serialization is trivial; the type forbids fractional cents existing at all.

## Phase F/G — Finalize

- Squash: `feat(sprint-07): payroll engine — money, queues, idempotent runs (closes #…)`
- Deferred issues: live FX rates adapter; off-cycle runs; payslip PDF (→ S9 scheduled).
- Flaw ledger: none new; note S6 cron flaw now has its S10 fix path confirmed (BullMQ exists).

**Recap "one big idea":** correctness under retry is the job — money code must be safe to run twice.
