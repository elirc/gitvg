# M2: reference answer (leases, fencing, heartbeats, timeouts)

## Q1: the zombie walk-through
Without a fence: A (stalled) and B both think they own the run. B re-executes step k (key `run:k` → the vendor dedupes keyed steps, but ChatBox double-posts). A wakes, finishes its
vendor call, and upserts StepRun k **after** B, overwriting B's output with A's (possibly different) output. Downstream steps rendered from B's output are now inconsistent with the
recorded history. Both may write `run.succeeded` and `finishedAt`. With a fence: B's claim bumped `fence` to 8. A's write `UPDATE … WHERE "runId"=$1 AND fence=7` affects 0 rows → A
aborts. Its vendor call may still have happened, which is exactly what the idempotency key is for.

## Q2: job lock vs run lease
The BullMQ lock protects a *job*, it lives in Redis, and it expires on stalls, which is precisely when you need protection. A run can also be executed through several jobs (replays,
wake-ups, manual re-enqueues, a second enqueue after a hook retry). The lease protects the **run**, lives with the truth (Postgres), and the store checks it on every write (fencing).

## Reference schema and claim
```sql
ALTER TABLE "Run" ADD COLUMN "leaseOwner" text, ADD COLUMN "leaseExpiresAt" timestamptz, ADD COLUMN fence int NOT NULL DEFAULT 0;
-- claim (in execute)
UPDATE "Run" SET "leaseOwner"=$worker, "leaseExpiresAt"=now()+interval '30 seconds', fence=fence+1, status='running'
 WHERE id=$run AND status NOT IN ('succeeded','failed') AND ("leaseExpiresAt" IS NULL OR "leaseExpiresAt" < now())
 RETURNING fence;                       -- 0 rows → someone else owns it → ack the job and exit
-- heartbeat (every 10 s while a step runs) = renewal
UPDATE "Run" SET "leaseExpiresAt"=now()+interval '30 seconds' WHERE id=$run AND fence=$myFence;   -- 0 rows → lost the lease → abort
-- checkpoint
UPDATE/INSERT StepRun … only if EXISTS (SELECT 1 FROM "Run" WHERE id=$run AND fence=$myFence)  -- in one tx
```
Sweeper (every 15 s): `SELECT id FROM "Run" WHERE status='running' AND "leaseExpiresAt" < now() FOR UPDATE SKIP LOCKED` → re-enqueue. **Q3 numbers:** lease 30 s, heartbeat 10 s
(3 misses before expiry, which tolerates GC pauses and a DB blip), sweeper 15 s → worst-case recovery ≈ 45 s < 60 s. The false positive (a live but frozen worker) is handled by fencing.

## Timeouts and breaker
J3's `AbortSignal.timeout` in `makeHttp`. Wrap `runAction` with `breakers.get(connector).canRequest()`: if open → throw `VendorDown` with `retryAfterMs = cooldown` (park, don't sleep:
incident 002's fixed version). Call `onSuccess`/`onFailure` per call. The breaker state must be shared across workers (Redis) or it's per-process theatre. Say which.

## dedupeWindow (Q4)
`SET relay:dedupe:${key} 1 NX PX ${windowMs}` before the call. If not set → skip and return the last known output (store it) or mark `deduped`. Semantics per connector after the change:
MailPost/CalendarLite exactly-once effect (vendor key) · SheetLite exactly-once *per key scope* (see review #9) · ChatBox at-most-once **within the window**, at-least-once
across a Redis loss. Label it in the builder.

## Tests
Two concurrent `claim()` calls against a real Postgres → exactly one gets a fence. A stale-fence checkpoint write → 0 rows. Timeout via a farm latency chaos knob → `VendorDown` → retry.
Sweeper with an expired lease → re-enqueued once.
