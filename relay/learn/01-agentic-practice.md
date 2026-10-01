# Relay agentic practice: direct an agent, then catch it being wrong

These drills turn Relay's existing incidents into practice at **directing** a coding agent. For each drill:
1. You diagnose by hand (the incident session in `learn/README.md`).
2. You write the spec.
3. An agent implements it.
4. You review the agent's work adversarially, then grade the result against the sealed rubric in `learn/_answers/01-agentic-practice.md`.

The full-length version of this workflow, for ladder M2 (lease + fencing), is `training/agentic/WORKFLOW.md`. Do drills A and B first; they're shorter.

**Ground rules for every drill**
- Work in a worktree of the incident branch (`training/lab/README.md` → "Incident worktrees"). Never let the agent work on `main`.
- Tell the agent explicitly: *no recursive deletes, no `git worktree remove --force`, no `pnpm install` inside a worktree* (the node_modules are junctions).
- Commit your spec **before** the agent starts, so you can't quietly move the goalposts afterwards.
- The agent's report is a claim, not evidence. Evidence is what you run and read yourself.

---

## Drill A: incident 003, "checkpoint read skipped" (60–75 min, after session 5)
**Before the agent (you, 20 min).** Write `learn/work/A-spec.md` (the `learn/work/` folder is yours; don't commit it to main). It must contain:
- The root cause in 3 sentences, naming the exact condition in `apps/engine/src/worker.ts` on the incident branch.
- The **invariant** the fix restores, in one sentence starting with "Resume must…".
- Acceptance tests (names plus what each one asserts). At least one must fail on the incident branch and pass after the fix.
- Out of scope: ChatBox's missing `dedupeWindow` enforcement (review #8) and adding BullMQ `attempts`.

**Implementer prompt (paste your spec underneath):**
```
You are fixing a bug in the Relay monorepo (pnpm, TypeScript, vitest, Prisma, BullMQ 5.79.3), in the worktree I opened on
branch training/incidents/003-checkpoint-read-skipped. Read apps/engine/src/worker.ts, executor.ts and durable.test.ts first.
Implement exactly the attached spec. Write the failing test first and show its failing output, then implement.
Do not touch packages/connectors, the retry policy, or the queue options. Run `.\node_modules\.bin\vitest run` in apps/engine and paste the output.
List every assumption you made about BullMQ job fields.
```
**Adversarial review prompt (fresh session, no implementer context):**
```
Review this diff to a durable workflow engine's resume logic. Report ONLY: whether resume can still skip reading checkpoints under any
delivery path (stall, manual re-enqueue, replay, Redis restore); whether any decision is based on queue metadata instead of Postgres;
whether the new test would fail if the fix were reverted; and any new fire-and-forget write. For each finding: file:line and the delivery path that breaks it.
```
**Then, in the lab:** run the incident 003 scenario (kill during `s2`) on the agent's branch and check `inspect.mts` for chat = 1.

## Drill B: incident 004, "retriable failed loop" (75–90 min, after session 6)
**Before the agent (you, 25 min).** Your spec must include:
- An error-classification table for **this** codebase: `ConnectorError` kinds (`packages/connector-sdk`), `ZodError` from `action.input.parse` (`worker.ts:112`), "unknown action",
  "no healthy connection", Prisma connectivity errors. For each one: retry the step / retry the run later / fail to a human.
- **Where the retry budget lives**, and why it can't live on the BullMQ job when every retry creates a new job.
- The terminal state: what the Run's `status` is after the budget runs out, and which event gets written.
- Acceptance: a trigger with `email: "ana.at.example.com"` ends in `failed` with **zero** re-enqueues. A `VendorDown` loop stops after N runs.

**Implementer prompt:** same skeleton as drill A, branch `training/incidents/004-retriable-failed-loop`, plus: *"The retry count must survive a new job being created. Show me the column or field
that holds it and the single statement that increments it."*

**Adversarial prompt addition:** *"Can any error class still loop forever? Is the budget incremented atomically with the status change? Do two layers (executor `runWithRetry` and
run-level re-enqueue) now multiply retries?"*

**Then, in the lab:** seed the poison trigger and time it. The run must reach `failed` within your budget, and `RunEvent` for it must stop growing.

## Drill C: incident 005, "heartbeats written as history" (60 min, after session 7)
**Before the agent.** Your spec states the principle in your own words ("liveness is ___, history is ___"), then names the storage for each:
the `StepRun` column or Redis key for liveness, and the event types that remain in `RunEvent`. It also covers the API contract change for `GET /api/runs/:id` (`apps/api/src/routes/runs.ts:23-37`)
and a batched clean-up plan for the existing rows.
**Delegate:** the implementation plus a fake-timer unit test. **Do by hand:** the clean-up SQL review. Read every `DELETE` the agent writes and ask "how many rows does this lock at once?"
**Then:** run `training/_answers/tools/inc005-history-cost.mts` before and after. The event count for a long step must no longer grow with time.

## Drill D: delegate a *test*, not a fix: J1's integration test (45 min, during session 4)
You've already made the queue-name fix by hand. Now ask an agent to write only the **gated integration test** from `training/ladder/J1-engine-boots-smoke-test.md`
("enqueues a run for a one-step relay against the in-process vendor farm and asserts `succeeded`, skipped visibly without `REDIS_URL`/`DATABASE_URL`").
Then check three things yourself:
1. With the env vars unset, the test output says **skipped**, not passed.
2. Temporarily put `"relay:runs"` back: the test **fails** (paste it).
3. The test drives the real `Worker` and `Queue`, not `executeRun` with fakes. Grep the test for `from "bullmq"`.

---

## Verification checklist: before you trust agent output in Relay
Tick each box with evidence (pasted output or file:line), not a feeling.
- [ ] **Tests ran, and you ran them.** `apps/engine`: `.\node_modules\.bin\vitest run` in the worktree (not `npx`, which picks up a global vitest). The count went up by the tests the spec promised.
- [ ] **The new test fails without the fix.** `git stash` the source change, keep the test, run it, see red, then `git stash pop`.
- [ ] **Fakes aren't stronger than reality.** If a test injects a vendor, does its idempotency match the real connector's declared strategy (`packages/connectors/src/*.ts`)? (On-ramp 5 is the trap.)
- [ ] **Every Postgres write in `worker.ts` is accounted for.** List each `prisma.*.create/update/upsert` the diff adds or moves, and mark it awaited or fire-and-forget. No new `.catch(() => {})`.
- [ ] **Decisions come from Postgres, not queue metadata.** Grep the diff for `attemptsMade`, `attemptsStarted`, `stalledCounter` and `jobId`, and justify every hit.
- [ ] **The crash windows still hold.** For each new `await` between a vendor call and a checkpoint, write down what the DB says if the process dies there.
- [ ] **Status vocabulary stays in one place.** Any new status string (`waiting`, `retrying`) is added to `RunStatus` in `packages/shared/src/run.ts`, not just written as a string.
- [ ] **Schema changes are expand-only.** New nullable columns or defaults in `packages/db/prisma/schema.prisma`, no renames, and the fix still works while old rows have NULL.
- [ ] **The lab agrees.** `inspect.mts` vendor counts match the expected side effects for the incident scenario (the vendor's log is the ground truth, not the Run row).
- [ ] **No security regressions.** The diff doesn't widen `/api/runs*` (already unauthenticated, review #16), doesn't log decrypted tokens (`usedSecrets`/`redactSecrets` in `worker.ts`), and doesn't touch the KEK default in `apps/engine/src/env.ts`.
- [ ] **No placeholder behaviour.** Search the diff for `TODO`, `as any`, `setTimeout` used as a fix, a sweeper that's defined but never started, or lowered test counts.
