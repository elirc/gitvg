# Sprint Playbooks

> **Snapshot note (2026-10-06):** no Meridian code or sprint PRs exist in this repository. See the note at the top of [SPEC.md](../../SPEC.md).

Execution scripts for the 15-sprint build of **Meridian** (see [SPEC.md](../../SPEC.md)). The AI authors all code, commits, PRs, teaching comments, and design-debate threads; the junior engineer **observes and studies** each merged PR.

**Start here:** [00-workflow.md](00-workflow.md) — the standard ritual (Phases A–G) every sprint follows. Each sprint file below only specifies what is unique to that sprint: the ordered commit narrative, teaching-comment placements, planted debates, and post-merge steps.

## Phase 1 — MVP

| Sprint | Playbook | Headline |
|--------|----------|----------|
| 01 | [sprint-01.md](sprint-01.md) | Monorepo, tooling, CI, walking skeleton |
| 02 | [sprint-02.md](sprint-02.md) | Auth, orgs, RBAC, multi-tenancy (IDOR arc) |
| 03 | [sprint-03.md](sprint-03.md) | Worker CRUD done excellently; audit log |
| 04 | [sprint-04.md](sprint-04.md) | Hire wizard + lifecycle state machine |
| 05 | [sprint-05.md](sprint-05.md) | Dashboard, E2E suite, first deploy → `v0.5.0` |

## Phase 2 — Full product

| Sprint | Playbook | Headline |
|--------|----------|----------|
| 06 | [sprint-06.md](sprint-06.md) | Time off: date math, accruals, race-condition arc |
| 07 | [sprint-07.md](sprint-07.md) | Payroll engine: money, queues, idempotency (flagship) |
| 08 | [sprint-08.md](sprint-08.md) | Expenses: reuse sprint, junior→senior dialogue format |
| 09 | [sprint-09.md](sprint-09.md) | Invoicing: webhooks, PDFs, mock payment provider |
| 10 | [sprint-10.md](sprint-10.md) | Compliance, email infra, feature flags |
| 11 | [sprint-11.md](sprint-11.md) | Typed events, notifications, SSE real-time |
| 12 | [sprint-12.md](sprint-12.md) | Reporting: raw SQL, caching, streamed exports |
| 13 | [sprint-13.md](sprint-13.md) | Hardening: audit-driven perf + security sweep |
| 14 | [sprint-14.md](sprint-14.md) | Accessibility, i18n, design system |
| 15 | [sprint-15.md](sprint-15.md) | Observability, incident drill, `v1.0.0` |

## Cross-sprint devices

- **[flaw-ledger.md](flaw-ledger.md)** — deliberately planted imperfections and where each is harvested (author-private until the Sprint 13 recap).
- **Long arcs the learner should watch:** the Approval model (S6 → S8 → S9), the StorageService interface (S4 → S8 → S9 → S12), idempotency (S6 → S7 → S9 → S10 → S11 → S15), and the event-durability debate (S8 → S11 → S15).
