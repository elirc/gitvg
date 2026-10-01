# Learn Relay: a study guide for durable execution (junior on-ramp)

## What this app is and why it's in the portfolio
Relay is a Zapier-style workflow engine. `apps/api` (Fastify) writes a `Run` row and pushes a pointer onto a BullMQ queue (`apps/api/src/queue.ts`, `routes/hooks.ts`).
`apps/engine/src/worker.ts` picks the job up and runs each step against fake vendors (`packages/vendor-farm`, `packages/connectors/src/*.ts`). It checkpoints every
finished step as a `StepRun` row and sends a stable idempotency key with every side effect (`apps/engine/src/idempotency.ts`).
It's the portfolio's **durable-execution lab**: work that has to survive a killed process, a redelivered job, a new relay version and the passage of time.
One catch you have to know up front: **`main` cannot boot.** BullMQ 5.79.3 rejects the queue name `relay:runs`, and all 151 tests stay green anyway
(`training/README.md`, review #1). Everything runnable in this guide happens on `training/base/engine-boots`, which is main plus a 2-file rename. All five incident branches sit on top of that branch.

## Before you run anything (read once)
- `node_modules` was removed on 2026-09-24 to free disk space (`opusorganize/apprenticeship/PROGRESS.md`). Run `pnpm install --frozen-lockfile` and then
  `pnpm --filter @relay/db generate` before any test. If you skip the generate, API tests fail with "@prisma/client did not initialize" (batch report).
- Docker's data was wiped on 2026-09-24, so the first `training/lab/lab.ps1 up` pulls Postgres 16 and Redis 7 again. That takes a few minutes.
- **Never** `rm -rf` / `Remove-Item -Recurse` a worktree or `node_modules`. The lab shares `node_modules` through junctions, and a recursive delete follows the junction into the real folder.
  Use `training/lab/worktree-links.ps1 -Remove` first, then `git worktree remove` (see `training/lab/README.md`).

## Prerequisites (the fundamentals you need first)
| # | Fundamental | Where to learn it |
|---|---|---|
| 1 | `async`/`await`, awaited vs fire-and-forget promises (`void promise.catch(() => {})`) | Read `apps/engine/src/worker.ts:83-91` and `executor.ts:61-74`. On-ramp exercise 6 checks it. |
| 2 | Rows, unique constraints and what a transaction does (and doesn't) cover | `packages/db/prisma/schema.prisma` (`Run`, `StepRun`, `RunEvent`) + [curriculum 03](../../../opusorganize/apprenticeship/curriculum/03-concurrency-races.md) |
| 3 | Queues deliver **at least once**; idempotency keys make repeats harmless | [curriculum 02](../../../opusorganize/apprenticeship/curriculum/02-idempotency.md), then [01 outbox](../../../opusorganize/apprenticeship/curriculum/01-transactional-outbox.md) ("truth first, then work") |
| 4 | Retries, backoff and timeouts, and why retries belong at ONE layer | [curriculum 14](../../../opusorganize/apprenticeship/curriculum/14-load-backpressure-timeouts.md) + `apps/engine/src/executor.ts:18-37` |
| 5 | Durable execution: checkpoints, determinism, leases, timers | [curriculum 18](../../../opusorganize/apprenticeship/curriculum/18-durable-execution.md) (read it in session 5, not before) |
| 6 | Checking code you didn't write, whether it came from an AI or from a teammate | [curriculum 05](../../../opusorganize/apprenticeship/curriculum/05-verify-before-trust.md) |

## Study route (10 sessions, about 13 hours; then the long tail in `training/README.md`)
Each session ends with an exit criterion that someone else could check. Don't move on until you meet it.

| # | Time | What you do (exact files / branches) | Exit criterion |
|---|---|---|---|
| 1 | 60 min | **Read-only orientation.** `training/navigation/FIRST_CHANGE.md`, then trace one run by hand: `apps/api/src/routes/hooks.ts:18-29` → `queue.ts` → `apps/engine/src/worker.ts:233-259` → `executor.ts:87-112`. Do on-ramp exercises **1–3** (`learn/00-onramp.md`). | You can draw API → Postgres → Redis → engine → vendor on paper, label every write, and say which store is "truth" and which is "work", without notes. |
| 2 | 75 min | **Install and see a working engine.** Install (above). Run `pnpm --filter @relay/engine test`. Then follow `training/lab/README.md` "Your first run" on main and watch it crash. Next, create the `training/base/engine-boots` worktree (`git worktree add ..\relay-base training/base/engine-boots` + `worktree-links.ps1`) and run 2 seeded runs there. **Don't** run `git diff main training/base/engine-boots` yet: that diff is J1's answer. On-ramp **4–5**. | Engine tests green (52). You pasted the main crash line (`Queue name cannot contain :`). `inspect.mts --verbose` on the base worktree shows 2 `succeeded` runs, and you can say which vendor calls each one made. |
| 3 | 90 min | **Blind review.** `training/review/EXERCISE.md` (60 min, timed), then `review/COMPARE.md` against `training/_answers/review.md`. | At least 5 written findings with file:line from **before** you opened the answer. COMPARE filled in, including one finding you missed and why you missed it. |
| 4 | 90 min | **J1, engine boots** (`training/ladder/J1-engine-boots-smoke-test.md`) on a branch off main. Answer its 5 "Explain before touching" questions in writing first. | On your branch, lab `seed.mts --runs 1` reaches `succeeded` **without** `--root`. Your new test **fails** when you revert your rename (paste both outputs). |
| 5 | 90 min | **Durable-execution theory + your first incident.** Read curriculum 18. Do on-ramp **6–8**. Then do `training/incidents/003-checkpoint-read-skipped.md` in a worktree of `training/incidents/003-checkpoint-read-skipped`. | Root cause written in your notes **before** you open `_answers/incident-003.md`. Lab shows chat=2 on the incident branch and chat=1 on `training/base/engine-boots`. |
| 6 | 90 min | Incidents **002** (`parked-runs-never-wake`) and **004** (`retriable-failed-loop`). Same method: symptom → hypothesis → lab reproduction → cause in writing → open the answer. | For each one, a 5-line postmortem draft plus the name of the regression test that would fail on the incident branch. |
| 7 | 90 min | Incidents **005** (`step-heartbeat-events`, run `_answers/tools/inc005-history-cost.mts` only after you've committed to a cause) and **001** (`resume-on-latest-version`, the hardest one). | You can explain "liveness is state, not history" (005) and "replaying history against different code is non-deterministic" (001) out loud in under 2 minutes each. |
| 8 | 2 × 90 min | **Agentic core.** `learn/01-agentic-practice.md` drills A and B, then `training/agentic/WORKFLOW.md` (ladder M2 lease + fencing) end to end. | Each drill has your spec, the agent's diff, your review notes, and the verification checklist with every box backed by evidence. Your M2 explanation scores at least 7/10 on the WORKFLOW rubric. |
| 9 | 60 min | `training/navigation/TRADEOFFS.md` (5 "Why?" drills) + `CHANGE_REQUEST.md` ("Delay step"). | Written answers compared with `_answers/navigation-*.md`. The Delay-step design stores the timer in Postgres, not only in Redis (you learned why in incident 002). |
| 10 | 90 min | **Interview kit.** `training/interview/TECHNICAL_QUESTIONS.md` Q8–Q13, then `MOCK_DEFENSE.md` with a partner or an agent playing the interviewer. | You answer Q8–Q13 aloud without notes, and you score at least 16/24 on the `MOCK_DEFENSE.md` rubric, with no 0 on items 2 (crash windows) or 8 (honesty). |

**After the route** (still part of this lab): J2 → J3, M1 → M4 → M3, S1 → S3, in the order given in `training/README.md` (about 30 more hours).

## Do vs. delegate (the agentic-era split)
Rule of thumb: **you** own understanding, diagnosis, the spec and the verdict. An **agent** may type code, run scaffolding and draft tests, but only after you've written down what "correct" means.

| Session | Do by hand (never delegate) | Delegate to a coding agent, then verify |
|---|---|---|
| 1 | All reading and the trace diagram. This is how you build the mental model; an agent's summary doesn't give you one. | Nothing. |
| 2 | Reading the crash and deciding what it means | Running the install, lab commands and worktree setup. Check the result with `inspect.mts` yourself. |
| 3 | The whole review. An agent's findings would contaminate your blind read. | After COMPARE: ask an agent to "find what I missed", then check each claim against the file:line. |
| 4 | The 5 "Explain" answers and where the shared constant lives | Writing the gated integration test. Verify that it fails on the old name and **skips visibly** without Redis. |
| 5–7 | Hypothesis, root cause, postmortem | Lab chores (seed/kill/inspect scripts) and drafting the regression test **after** you've named the cause |
| 8 | Spec, failure-window table, acceptance tests, the accept/reject call on every review finding | Implementation (implementer agent) and a second-opinion review (adversarial agent, fresh context) |
| 9–10 | All of it. Interviews test *your* head. | An agent may play the interviewer. |

## How you know you're done here
- [ ] All 10 exit criteria met, and the evidence is in your notes (pasted outputs, not "it worked").
- [ ] You can explain, without notes: why checkpoint + idempotency key closes the crash window in `executor.ts:106-107`; why `dedupeWindow` (ChatBox) is weaker than `vendorKey`;
      what a lease with fencing protects that BullMQ's job lock doesn't; why a timer that lives only in Redis is a bug.
- [ ] `learn/_answers/00-onramp.md`: at least 7 of 8 answers correct before you opened it.

**Next in the competency graph:** `Desktop\astra5` (sagas and compensation across Next.js + .NET, [curriculum 16](../../../opusorganize/apprenticeship/curriculum/16-sagas-vs-2pc-vs-outbox.md)).
Relay's S1 (compensation derived from checkpoints) and astra5's `Worker.cs:70-78` crash window are the same failure-window reasoning in a different language.
After that, go to `gitvg\folio` (CRDT/offline sync).
