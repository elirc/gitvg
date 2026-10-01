# SEALED: rubrics for Relay's agentic drills
Grade your **spec** first (was it good enough to direct an agent?), then the **agent's output**, then **your review** (did you catch what was wrong?).
The root causes are in `training/_answers/incident-00N.md`. This file only grades the direction and verification work.

## Drill A: incident 003
**Spec (0–10)**
- 3 pts: the root cause names the `job.attemptsMade > 0` gate on the checkpoint read, and explains that a killed worker's job is *stalled* (the `stc` counter goes up), not a failed attempt, so `attemptsMade` stays 0.
- 3 pts: the invariant reads something like *"Resume must always consult checkpoints (StepRun) on every delivery; queue metadata never decides it."*
- 2 pts: an acceptance test that simulates a second delivery with `attemptsMade: 0` after a crash past `s1`, and asserts that only the unfinished steps run.
- 2 pts: out of scope is explicit (ChatBox `dedupeWindow`, BullMQ `attempts`), which keeps the agent from "fixing" the symptom by adding dedupe.

**Agent traps you should have caught**
- It swaps the gate for `job.attemptsStarted > 1` or `job.stalledCounter > 0`. That's still queue metadata, and it breaks on manual re-enqueue, replay or a Redis restore. **Reject.**
- It adds `attempts: 3` to `enqueueRun`. That changes retry behaviour and doesn't fix resume. **Reject** (out of scope).
- It adds a ChatBox seen-set. It's out of scope and hides the real bug (the test would pass without the resume fix). **Reject, file separately.**
- Its test calls `executeRun` with a pre-filled `completed` set. That never exercises the worker's gate, so it passes on the incident branch too. **Test doesn't test the claim.**
- The acceptable minimal fix: revert the gate (always run `stepRun.findMany`), or gate on `run.startedAt != null` (Postgres state) if the author insists on saving the query.

**Review (0–5)**: 1 point each for flagging any of the above, plus 1 for running the lab scenario and getting chat = 1.

## Drill B: incident 004
**Spec (0–10)**
- 3 pts: the classification table puts `ZodError`/`BadInput`/`ExprRenderError`/"unknown action"/"no healthy connection" in **fail to a human** (deterministic),
  `RateLimited`/`VendorDown` in retry, `AuthFailed` in fail (and mark the connection unhealthy), and Prisma connectivity errors in retry-run-later.
- 3 pts: the budget lives **in Postgres on the Run** (`attemptCount`), incremented in the same `UPDATE` that sets `retrying`, with `RETURNING` used for the decision.
  Or BullMQ's own `attempts` on the *original* job. Never `job.attemptsMade + 1` on a freshly created job.
- 2 pts: the terminal state is `failed` + `finishedAt` + a `run.failed` event with the reason, and `failed`/`retrying` are handled in `RunStatus`.
- 2 pts: acceptance includes "zero re-enqueues for a poison input" and "stops after N for VendorDown".

**Agent traps**
- It classifies by *message text* (`err.message.includes("Invalid")`). That's fragile. Classify by type or `kind`.
- Read-then-write budget (`findUnique` → `update attemptCount: run.attemptCount + 1`): two deliveries both read the same value. Use `{ increment: 1 }` / SQL `+ 1` with `RETURNING`.
- Retries at two layers: `runWithRetry`'s 4 attempts **times** N run-level retries. The spec should say which layer owns which errors ([curriculum 14](../../../../opusorganize/apprenticeship/curriculum/14-load-backpressure-timeouts.md)).
- It catches every error as non-retriable "to be safe". That breaks recovery from real `VendorDown` episodes.

**Review (0–5)**: 1 each for the traps above, plus 1 for timing the poison run to `failed` in the lab.

## Drill C: incident 005
**Spec (0–10)**
- 3 pts: "liveness is **state** (overwrite one value), history is **transitions** (append, keep)". Liveness goes to `StepRun.heartbeatAt` (or a Redis key with a TTL). `RunEvent` keeps only transitions.
- 2 pts: a heartbeat interval of about 10–30 s, justified (the stuck threshold is about 3× the interval). It doubles as the lease renewal in ladder M2.
- 2 pts: `GET /api/runs/:id` gets paginated (`afterSeq` + `limit`), and the run page loads the last N events.
- 3 pts: the clean-up deletes in batches with pauses (for example `ctid IN (… LIMIT 10000)` in a loop) and never runs one big `DELETE … WHERE type='step.heartbeat'`. Mentions autovacuum and partitioning as the long-term fix.

**Agent traps**
- It adds an index or pagination only. The read gets faster, but the table still grows by about 73 M rows/day.
- It lowers the heartbeat interval to 10 s but still writes `RunEvent` rows. Growth is 10× smaller and still unbounded.
- It writes the heartbeat with `void prisma.stepRun.update(...).catch(() => {})`. A failed heartbeat must be visible, because it means the lease is at risk.
- The fake-timer test asserts "≤ 3 events" but never advances the timers. Check that `vi.advanceTimersByTime` is actually called.

**Review (0–5)**: 1 each for the traps, plus 1 for before/after numbers from `inc005-history-cost.mts`.

## Drill D: J1 gated integration test
Pass only if all three checks are backed by pasted output:
1. Unset env → the vitest output shows the test as **skipped** (`it.skipIf(!process.env.REDIS_URL || !process.env.DATABASE_URL)` or `describe.skipIf`). A test that `return`s early
   and reports "passed" is a silent pass. **Fail.**
2. Reverting to `"relay:runs"` makes it red with `Queue name cannot contain :`.
3. It imports `Queue`/`Worker` from `bullmq` and drives a real run to `succeeded` against the vendor farm, not `executeRun` with fakes.
Reference shape: `training/_answers/ladder-J1.md` "Reference change".

## Scoring overall
- Spec at least 7/10 on A and B means you can direct an agent on this codebase without it steering you.
- Review at least 3/5 means you catch plausible-but-wrong changes. Below 3: repeat the drill on the next incident before moving on to `training/agentic/WORKFLOW.md`.
