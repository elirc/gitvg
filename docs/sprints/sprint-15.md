# Sprint 15 — Production Readiness & v1.0 Release

**Branch:** `sprint-15/production-readiness` · **Size:** L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** Operate the software, don't just write it: logs/traces/metrics wired end-to-end with correlation ids, alerting on the S13 SLOs, graceful shutdown and deploy safety, runbooks, a **scripted incident drill with a blameless postmortem**, and the `v1.0.0` release.

---

## Phase A — Setup

Issues:
1. `Observability: structured logs + request ids end-to-end, OTel traces, Sentry, metrics dashboard`
2. `Alerting on SLO breach, queue backlog, job failures, error-rate spikes`
3. `Ops hardening: graceful shutdown, readiness, backup/restore (tested), zero-downtime deploys`
4. `Runbooks: payroll stuck, queue backlog, webhook outage, DB restore, rollback`
5. `Incident drill + postmortem`
6. `Release engineering: changelog, staging/prod, v1.0.0`

## Phase B — Commit sequence

### Track 1 — See (commits 1–6)
| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(api): request-id middleware — generated at edge, propagated web → api → jobs → email` | id rides BullMQ job data and Event rows; Pino logs carry it everywhere |
| 2 | `feat(api): OpenTelemetry — traces on routes, prisma, bullmq; exported to hosted backend` | |
| 3 | `feat(web+api): sentry — release tagging, source maps, user/org context (no PII in events)` | |
| 4 | `feat(api): metrics — request rate/latency/errors, queue depth, job failure rate` | /metrics endpoint + dashboard JSON committed to repo |
| 5 | `feat(api): log hygiene pass — levels, no secrets/PII in logs, sampling for noisy paths` | includes a redaction test: log a fake payroll object, assert no salary in output |
| 6 | `docs: observability guide — how to trace one request across the system` | the "find request X" walkthrough with screenshots |

### Track 2 — Survive (commits 7–12)
| # | Commit | Contents / notes |
|---|--------|------------------|
| 7 | `feat(api): graceful shutdown — drain HTTP, finish/requeue jobs, close pools` | SIGTERM handling for both web and worker processes |
| 8 | `feat(api): readiness semantics finalized — deploy gates on /ready` | 🔗 closes the S5 teaching-comment promise |
| 9 | `ci: zero-downtime deploy verified — rolling deploy + smoke test gate` | migration-safety policy doc: expand/contract only, never breaking (🔗 S7 Act 1 becomes law) |
| 10 | `feat(ops): DB backup schedule + tested restore procedure` | the restore is actually run against staging in this sprint — evidence in the runbook |
| 11 | `feat(api): alerting rules — SLO breach, queue backlog, job-failure spike, error-rate jump` | routed to email/Slack webhook; alert philosophy: page on symptoms |
| 12 | `docs: runbooks — payroll stuck, queue backlog, webhook provider outage, restore, rollback` | each: symptoms → diagnosis → remediation → verification |

### Track 3 — Prove (commits 13–17)
| # | Commit | Contents / notes |
|---|--------|------------------|
| 13 | `test(drill): incident drill script — kill redis mid-payroll on staging` | the drill is executed for real; alert fires; runbook followed |
| 14 | `docs: postmortem 2026-xx — redis loss during payroll run (blameless template)` | timeline, impact, what worked (idempotent re-run from S7!), action items as issues |
| 15 | `fix(api): drill action item #1 — queue reconnect backoff + startup job-recovery sweep` | postmortems produce fixes, in the same sprint when cheap |
| 16 | `chore(release): changelog generation from conventional commits + staging/prod env docs` | |
| 17 | `docs: onboarding guide — new engineer productive in one day; curriculum index of all 15 sprints; README refresh` | |

## Phase C — Draft PR

"How to review": the observability guide (6) first — then trace one real request yourself using it → graceful shutdown (7) → **the drill: read 13 → 14 → 15 in order, they are the sprint's story** → runbooks.
PR body opens with: "This PR's deliverable is confidence, and the drill is the proof."

## Phase D — Teaching comments (~15)

Key placements:
- request-id propagation — 📘 correlation is the whole game: three pillars are useless if you can't join them; where the id must be manually carried (job boundaries)
- span attributes — 🔍 review-lens: orgId/runId on spans turns "it's slow" into "run 4812 is slow"
- PII redaction test — ⚠️ logs outlive databases (retention, backups, vendors); test redaction like any invariant
- graceful shutdown — 📘 SIGTERM → stop accepting → drain → requeue → exit; ⚠️ the job that's mid-flight when the pod dies — 🔗 S7 idempotency is what makes this survivable, say so explicitly
- deploy smoke gate — 📘 a deploy isn't done when the process starts; it's done when the smoke E2E passes
- tested restore — 📘 an untested backup is a hope; the restore drill evidence linked in the runbook
- alert rules — 📘 page on symptoms (SLO burn), ticket on causes (queue depth); alert fatigue kills on-call
- postmortem — 📘 blameless means systems-focused: "the system allowed X" not "person did X"; action items must be issues or they're theater
- drill fix commit — 🔗 the loop closes: incident → learning → code, inside one PR

## Phase E — Planted debate

**Thread: "Do we need the transactional outbox now?"** (the S8→S11 durability thread, final round)
- The drill killed Redis, not Postgres — Event rows survived; dispatcher caught up on restart. Evidence cited from the drill.
- Full outbox with a relay adds moving parts we've just proven we don't yet need.
- **Resolution:** current outbox-lite holds; written trigger (multi-service split or cross-DB consumers). Lesson: *let drills, not anxiety, drive architecture escalation.* Thread links all three prior rounds — the learner sees a 8-sprint-long decision evolve honestly.

## Phase F/G — Finalize & release

- Squash: `feat(sprint-15): observability, ops hardening, incident readiness (closes #…)`
- **Release sequence (in order):** merge → auto-deploy → smoke green → tag **`v1.0.0`** with generated changelog → GitHub Release notes (features by phase, credits the curriculum) → run the *extended* demo script (S5 script + payroll, expenses, invoicing, compliance, reports, notifications, locale switch) against production and record it → close milestone.
- Final Discussion post: **"v1.0 — the course retrospective"**: the competency-matrix from SPEC.md §4.3 revisited sprint-by-sprint; the complete flaw-ledger story; suggested re-reading order for learners who joined late; what a v2 (multi-service split, real payment provider, RTL) would teach next.

**Recap "one big idea":** production readiness is proven, not declared — trace a request, kill a dependency, restore a backup, and read what the system tells you.
