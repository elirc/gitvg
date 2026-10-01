# Relay training lab (B05, LAB tier): durable execution

Relay is the portfolio's **workflow-engine lab**: runs that must survive process death, redelivery, version changes and time. Everything here is about *durable execution*:
checkpoints, deterministic resume, activity idempotency under crashes, leases/heartbeats/timeouts, versioning in-flight runs, durable timers, and history growth.
Idempotency and races have their own pages, which are linked rather than re-taught: [01 outbox](../../../opusorganize/apprenticeship/curriculum/01-transactional-outbox.md),
[02 idempotency](../../../opusorganize/apprenticeship/curriculum/02-idempotency.md), [03 races](../../../opusorganize/apprenticeship/curriculum/03-concurrency-races.md),
[14 timeouts/retries](../../../opusorganize/apprenticeship/curriculum/14-load-backpressure-timeouts.md).

> **The repo's own course** (`docs/`, 15 sprint PRs, ADRs, `docs/sprints/flaw-ledger.md`) teaches the *design*. This lab tests it. Its most important finding is that the engine had
> **never run** on the locked dependencies (review #1). Everything labelled *lab* was run on this laptop on 2026-09-24 with `training/lab/`.

## Contents
| Folder | What | Answers |
|---|---|---|
| `lab/` | Docker Postgres/Redis + the fake vendor farm + the **real** engine worker + seed/inspect scripts | - |
| `ladder/` | J1 to J3, M1 to M4, S1 to S3 | `_answers/ladder-*.md` |
| `review/` | 60-min blind review of the engine + `COMPARE.md` | `_answers/review.md` (26 findings) |
| `incidents/` | 5 briefs, each with a bug committed on `training/incidents/NNN-*` | `_answers/incident-NNN.md` (+ `_answers/tools/`) |
| `navigation/` | architecture with evidence, first-change guide, 5 "Why?" drills, a change request ("Delay step") | `_answers/navigation-*.md` |
| `agentic/` | M2 (lease + fencing) via spec → implementer → adversarial reviewer → your explanation | graded against `_answers/ladder-M2.md` |
| `interview/` | stories, 20 questions, system design, mock defense, 24 flashcards | `_answers/interview-technical.md` |

## Branches
| Branch | What |
|---|---|
| `training/base/engine-boots` | main + the **minimal** queue-name fix so the worker runs. Every incident branch sits on it. Its diff is J1's minimal answer, so do J1 first. |
| `training/incidents/001-resume-on-latest-version` | Duplicate welcome emails and a missing sales alert, only for signups in flight during a publish + restart |
| `training/incidents/002-parked-runs-never-wake` | Runs stuck "waiting" for 22 h after a vendor rate-limit episode; no errors; queue empty |
| `training/incidents/003-checkpoint-read-skipped` | Duplicate chat posts after a node rotation; emails not duplicated |
| `training/incidents/004-retriable-failed-loop` | +3 M history rows overnight; three runs that never end |
| `training/incidents/005-step-heartbeat-events` | The run page takes seconds for long-running relays; RunEvent growing 20× faster |

## Suggested order (~45 to 55 h)
1. `lab/README.md` setup + your first run on main (it fails: that's the point) (1 h).
2. `navigation/FIRST_CHANGE.md` + `ARCHITECTURE.md` (1.5 h).
3. `review/EXERCISE.md` (1.5 h with COMPARE). Do it **before** anything that shows answers.
4. **J1** (engine boots + test) → J2 (nested render) → J3 (per-step retry + timeout) (8 to 10 h).
5. Incidents **003 → 002 → 004 → 005 → 001** (2 to 3 h each; 001 last, because it needs the most context).
6. M1 (determinism contract) → **M2 via `agentic/WORKFLOW.md`** → M4 (timers) → M3 (versioning) (4 to 5 days).
7. `navigation/TRADEOFFS.md` + `CHANGE_REQUEST.md` (3 h).
8. S1 (onboarding + approval + compensation), S2 (state migration + history), S3 (50× scale) (3 to 4 days).
9. `interview/` last (spoilers). Mock defense at the very end.

## Real bugs on `main` (not seeded). They're tickets: don't fix them on main
- The engine and API can't construct their BullMQ queue (`"relay:runs"`): J1 / review #1.
- Nested step config isn't rendered, and SheetLite's naturalKey then silently drops rows: J2 / review #9-10 (lab-proven).
- No vendor-call timeout, and the breaker/metrics/stuck detection aren't wired even though the postmortem says they fired: review #2-3.
- Failed runs are never retried (BullMQ attempts = 1), and pending runs are never swept: review #4.
- `RunEvent.seq` race silently drops events: review #6 (lab-proven).
- `dedupeWindow` is never enforced (ChatBox is at-least-once): review #8.
- The dev-login route is always on, and run history is unauthenticated: review #15-16.

## Existing learning trees in this repo
- `docs/` (sprints, curriculum notes, ADRs 0000-0016, runbooks, postmortem, threat model, `LEARNER-GUIDE.md`, ~3,000 lines): the original course. **KEEP.** Read it as the design, and
  use `review/` to check it against the code. The runbooks and postmortem describe unwired mechanisms. Treat them as exercise material (review #2), not as operating docs.
- `docs/sprints/flaw-ledger.md`: the spoiler list for the course's planted flaws (all harvested). None of this lab's incidents reuse them.
- `githelp.md`: generic git/GitHub operator notes. **IGNORE** for this lab.
