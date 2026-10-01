# M4: reference answer (durable timers, drift-free schedules)

## Q1: drift
`next = lastFire + interval` accumulates every lateness (poll granularity, DB latency, a long GC). 300 ms late per tick at a 5-min interval = 288 ticks/day → **86 s/day**, which is
10 min/week. That's visible to customers ("my 9:00 report now arrives at 9:10"). Anchored: `fireAt(k) = anchor + stagger + k·interval`. Lateness never compounds, and the tick index `k` is
a natural dedupe key.

## Reference design
```prisma
model Timer {
  id        String   @id @default(cuid())
  kind      String   // run_wake | schedule_tick | (S1) signal_timeout
  runId     String?
  bindingId String?
  fireAt    DateTime
  firedAt   DateTime?
  dedupeKey String   @unique   // run_wake: `${runId}:wake:${n}`  schedule: `${bindingId}:${k}`
  @@index([firedAt, fireAt])    // partial in SQL: WHERE "firedAt" IS NULL
}
```
Poller (every 1 s, batch 500):
```sql
WITH due AS (SELECT id FROM "Timer" WHERE "firedAt" IS NULL AND "fireAt" <= now() ORDER BY "fireAt" LIMIT 500 FOR UPDATE SKIP LOCKED)
UPDATE "Timer" t SET "firedAt"=now() FROM due WHERE t.id=due.id RETURNING t.*;
```
In the **same transaction**: schedule ticks insert the Run (`status pending`), and run wakes set `Run.status='pending'`. Commit, then enqueue (the Run row is the truth). A lost enqueue is
recovered by the pending-run sweeper (J1 follow-up). Schedule ticks are generated lazily: when tick `k` fires, insert tick `k+1` (`ON CONFLICT (dedupeKey) DO NOTHING`), so two schedulers
can't double-create.

Misfire: when the poller sees `fireAt < now() - interval` for a schedule, it computes the missed count, applies `recoveryRuns(policy, missed)` (skip → 0, runOnce → 1), and jumps `k` to
the current slot. Wire in `TriggerBinding.misfirePolicy`.

## Q2: numbers
200k schedules, mostly 15-min (free) → ~220 ticks/s on average, but staggered (`staggerOffsetMs`), so it's flat. A 1 s poll with batch 500 gives 1 s precision at ~1 query/s plus ~220 inserts/s.
The partial index keeps the due-scan tiny. Pro/business precision needs ≤ 5 s, so 1 s is fine.

## Q3 and Q4
Unpublished → `active=false`, so ticks aren't generated (on re-publish, restart from the current slot, not from history). Over quota → the tick fires, the run is created as `skipped_quota`
(an auditable record, not silence). BullMQ repeatable jobs keep the schedule **in Redis** (a flush loses every schedule), run in Redis time, and have no transactional link to
"create the Run". Fine for internal cron, wrong for a customer-facing guarantee.

## Tests
A fake clock with 1,000 ticks, each executed 300 ms late → fireAt(k) exact. Two pollers on one DB (`Promise.all`) → one Run per `dedupeKey`. A 3 h outage → the skip/runOnce counts.
