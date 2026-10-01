# Incident 002: sealed answer (lost wake-up)

## Root cause
PR #91 parks a run (`status: "waiting"`) and schedules its wake-up with `queue.add("execute", {runId}, { jobId: runId, delay })`. BullMQ treats `jobId` as a
**dedupe key**: if a job hash with that id already exists in *any* state (waiting, delayed, **active**, or completed and not yet removed), `add` is a no-op
that returns the existing job. No error, and no delayed entry.

- First park: the running job has an auto id ("7"), so `jobId: runId` is new → a delayed job is created → the run wakes after 8 s. ✅
- Second park: the job now running **is** `runId`. `add(jobId: runId)` finds itself (active) → no-op → the job returns normally → BullMQ marks it completed
  (`finishedOn` set; `removeOnComplete: 1000` keeps the hash) → **nothing will ever run this again**. The run row says `waiting` forever.

Runs that hit exactly one 429 recovered, which is why the PR's unit test and a quick manual test passed. Only a *sustained* rate limit (two or more parks) loses the timer.
Lab (2026-09-24): `rate429: 1, retryAfterSec: 8` → two "parked" log lines, `ZCARD delayed = 0`, job `finishedOn` set, run `waiting`. The farm was restarted without chaos,
and the run was still `waiting` a minute later.

Contributing: (a) the wake-up lives **only in Redis**. ADR-0002 says Redis holds work and Postgres holds truth, yet here the only record of "wake at T" is a Redis
key. (b) Nothing sweeps `waiting` runs whose wake time has passed. (c) `waiting` isn't in `RunStatus` (`packages/shared/src/run.ts`), so dashboards and the UI don't treat it as a state with an SLO.

## Diagnostic path
1. "Waiting, 0 delayed jobs" means the timer is gone, not late. Look at the job hash: `finishedOn` set → BullMQ thinks the work is complete.
2. Correlate with the log: two parks per stuck run, one per recovered run → the second `add` is the one that doesn't take.
3. Read BullMQ `addJob` semantics for a duplicate `jobId` (the "duplicated" event). Confirm in the lab with `redis-cli MONITOR` or by logging the returned job's id and state.

## Fix
- **Timer truth in Postgres:** add `Run.wakeAt timestamptz` (plus an index on `(status, wakeAt)`). Parking = `UPDATE "Run" SET status='waiting', "wakeAt"=now()+delay`. The queue job is a
  *hint*. A sweeper (every 15 s, `SELECT … WHERE status='waiting' AND "wakeAt" < now() FOR UPDATE SKIP LOCKED`) re-enqueues anything whose hint was lost. This is the same
  "truth first, then work" shape as the outbox ([curriculum 01](../../../../opusorganize/apprenticeship/curriculum/01-transactional-outbox.md)).
- If you keep a dedupe id, make it **unique per wake**: `jobId: \`${runId}-wake-${attemptNo}\`` (BullMQ 5 also rejects `:` in custom ids). Or drop `jobId` and rely on
  a run-level claim (ladder M2) to make duplicate wake-ups harmless.
- Add `waiting` to `RunStatus`, and alert on "oldest waiting run past its wakeAt > 5 min".
- **Recovery for the 412:** `UPDATE "Run" SET status='pending' WHERE status='waiting' RETURNING id` → enqueue each. It's safe because resume skips checkpointed steps and every
  step that can repeat carries a `(runId, stepId)` key the vendor dedupes (MailPost/SheetLite/CalendarLite). ChatBox is only at-least-once, so accept or check the channel.

## Regression test
Integration (Redis from the lab compose, `describe.skipIf(!process.env.REDIS_URL)`): a job that parks twice (a fake runAction that throws `RateLimited(8s)` twice, then
succeeds). Assert the run reaches `succeeded` within about 20 s. Unit: a sweeper test with a fake clock that re-enqueues a `waiting` run whose `wakeAt` is in the past.

## Postmortem (model)
Impact 412 runs delayed 22 h+ (the customer automations silently didn't happen) · Trigger: a 45 min MailPost 429 storm · Root cause: a timer stored only as a
deduplicated queue job, colliding with its own id · Detection gap: no "overdue timer" signal · Actions: wakeAt in Postgres + sweeper, per-wake job ids, a
status vocabulary including `waiting`, and an alert on overdue timers.
