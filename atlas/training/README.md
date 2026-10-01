# Atlas: B02 apprenticeship materials (LAB tier)

Atlas (EOR/payroll API, C#/.NET 10, hexagonal, outbox, idempotency middleware, v1/v2 contracts, 922 tests) is
already a finished course. This pack **doesn't repeat it**. It trains what the course left thin:
**SQL plans and indexing at 1M+ payroll rows, backward-compatible API evolution with real contract tests, Azure
deployment with rollback, observability for payroll runs, and performance.** Authz, idempotency and outbox are
already well covered elsewhere in the archive. They appear here only where they meet those themes.

## Spoilers: don't open these before the exercises
- `FLAW-LEDGER.local.md`, `docs/sprints/flaw-ledger.md`: the course's own planted flaws (all 5 already fixed). Not
  reused here, but reading them first anchors your review on the wrong things.
- `docs/sprints/sprint-*.md`, `docs/postmortems/*`, `docs/security/sprint-13-audit.md`: written from the
  already-knows-the-answer side.
- `training/_answers/`: sealed. Open a file only after you've written your own answer.
- `training/navigation/ARCHITECTURE.md` states several review findings as facts. Do the **review before** reading it.

## Suggested order (≈ 32–40 h total, spread over 3–4 weeks)
| # | What | File | Time |
|---|---|---|---|
| 1 | Blind review (cold, 60 min) + compare | `review/EXERCISE.md`, `review/COMPARE.md` | 2 h |
| 2 | Onboarding + architecture | `navigation/ONBOARDING.md`, `navigation/ARCHITECTURE.md` | 1.5 h |
| 3 | Junior warm-up | `ladder/J1-filter-runs-by-state.md` | 2 h |
| 4 | Incident: slow payslip history (plans, indexes) | `incidents/001-payslip-history-latency.md` | 1.5 h |
| 5 | Mid: cost report at 1.3M payslips (Postgres + SQL Server plans) | `ladder/M1-cost-report-at-1m-payslips.md` | 4 h |
| 6 | Incident: run list OOM (over-fetching) | `incidents/003-run-list-memory.md` | 1.5 h |
| 7 | Junior+: unpaid leave actually deducted | `ladder/J2-unpaid-leave-in-payroll.md` | 3 h |
| 8 | Incident: partners break on "invisible" change | `incidents/002-partner-sync-null-fields.md` | 1.5 h |
| 9 | Mid→senior: v3, deprecations, golden contract tests | `ladder/M3-payslip-v3-and-contract-tests.md` | 5 h |
| 10 | Mid: observability that tells the truth | `ladder/M4-payroll-run-observability.md` | 3 h |
| 11 | Incident: payroll-day log cap + PII | `incidents/005-payroll-day-log-cap.md` | 1.5 h |
| 12 | Incident: canary healthy, rollback worse | `incidents/004-canary-rollback.md` | 1.5 h |
| 13 | Senior: ACA + Azure SQL with rollback | `ladder/S1-azure-container-apps-azure-sql.md` | 4 h |
| 14 | Agentic: ship M2 with an agent, verify it | `ladder/M2-prepare-run-at-scale.md` + `agentic/WORKFLOW.md` | 3–4 h |
| 15 | Senior: payroll as a durable job | `ladder/S2-payroll-as-a-background-job.md` | 3 h |
| 16 | Trade-offs + change request | `navigation/TRADEOFFS.md`, `navigation/CHANGE_REQUEST.md` | 2 h |
| 17 | Interview kit | `interview/*` (stories last, after doing the work) | 3 h |

## Incident branches (5)
Each is a realistic PR on top of `main` @ 4df694c. Every one builds, and every one passes the full test suite
(001 and 003 re-blessed the OpenAPI document). The briefs describe symptoms only.
```
training/incidents/001-payslip-history-latency
training/incidents/002-partner-sync-null-fields
training/incidents/003-run-list-memory
training/incidents/004-canary-rollback
training/incidents/005-payroll-day-log-cap
```
Check one out **in a worktree**. Never in the main tree, which has local changes:
```
git -C C:\Users\Owner\Desktop\gitvg\atlas worktree add ..\atlas-inc-001 training/incidents/001-payslip-history-latency
git -C C:\Users\Owner\Desktop\gitvg\atlas diff main...training/incidents/001-payslip-history-latency
```

## Central concept pages to use (don't duplicate them here)
`Desktop\opusorganize\apprenticeship\curriculum\`: 01 transactional outbox (review #11, S1/S2 dispatcher), 02 idempotency
(M2 race, S2), 03 concurrency races (M2 double-prepare), 04 characterization tests (M3 goldens), 05 verify-before-trust
(agentic exercise, review AI-smells). This repo's own `docs/concepts/query-shape.md`, `contract-evolution.md` and
`observability.md` are good companion reads, but check their claims against the code (see review #7).

## Existing learning docs in this repo (verdicts)
- `docs/adr/` (19 ADRs): **KEEP.** High quality and referenced throughout. ADR-0015/0017/0018 are the "why" behind
  M3/M1/M4.
- `docs/concepts/` (15 pages): **KEEP**, with a caveat. `contract-evolution.md` overclaims ("proven, not asserted").
  `query-shape.md` and `observability.md` are candidates to **MERGE** into central curriculum pages once a second
  project needs "query shape vs object shape" and "observability signals" (see the report).
- `docs/runbooks/`: **KEEP / CONVERT.** `deploy.md` is the raw material for INC-004 and S1. Its rollback section is
  what INC-004 corrects.
- `docs/postmortems/`: **KEEP** (spoiler-flagged). Good format templates for your own postmortems.
- `docs/sprints/`, `LEARNER-GUIDE.md`, `docs/curriculum/SPEC.md`, `docs/COURSE-RETROSPECTIVE.md`: **KEEP** as the
  original course. Do it before or after this pack, not during.
- `FLAW-LEDGER.local.md`: **IGNORE** (an author-private duplicate of `docs/sprints/flaw-ledger.md`).
