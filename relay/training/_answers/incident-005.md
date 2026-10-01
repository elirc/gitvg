# Incident 005: sealed answer (heartbeats written as history)

## Root cause
PR #97 emits a `step.heartbeat` **RunEvent row** every 1 s while a vendor call is in flight (`executor.ts` `runWithRetry`, `setInterval`). RunEvent is the
append-only, forever-retained history that `GET /api/runs/:id` loads **in full** (`apps/api/src/routes/runs.ts:26-29`, no limit, no pagination). Liveness is
*state* (one value that is overwritten), and the PR stored it as *history* (a row per tick).

Q1: a 12 h step is 43,200 heartbeat rows for one run. At 850 in-flight steps on average, that's 850 inserts/s ≈ 73 M rows/day, which matches the dashboard (71.9 M heartbeats).
Measured in the lab (`_answers/tools/inc005-history-cost.mts`, 2026-09-24): the run-detail query takes 17 ms at 10 events, 66 ms at 1k, 604 ms at 10k and **3.4 s / 10 MB at 50k**.
The lab relay run went from 8 events to 19 for ~12 s of vendor latency.

Q2: `emit` is fire-and-forget (`void prisma.runEvent.create(...)`). Each heartbeat takes a connection from the same Prisma pool (default size `num_cpus*2+1`) that the
checkpoint `stepRun.upsert` needs, so checkpoint writes queue behind 850/s junk inserts (6 → 41 ms p95). Every insert also maintains two indexes (`@@unique([runId,seq])`, `@@index([runId,seq])`) and WAL.
The `seq = count(*)` at run start also gets slower as a run's history grows (76 ms at 50k in the lab).

## Diagnostic path
1. The size, not the time, grew: payload p95 went from 9 KiB to 11 MiB. Look at what's *in* the response → `step.heartbeat` dominates.
2. `SELECT type, count(*) FROM "RunEvent" WHERE at > now()-'1 day' GROUP BY 1` → one type is 97% of rows.
3. Correlate the insert rate with in-flight steps, not with runs. That's the signature of a timer-driven writer.

## Fix
- **Liveness as state:** `StepRun.heartbeatAt timestamptz` (plus `status='running'`, and `startedAt` for the attempt), updated with `UPDATE … SET "heartbeatAt"=now() WHERE id=$1 AND lease_owner=$me`
  every 10 to 30 s (it's also the lease renewal in ladder M2). Or a Redis key with a TTL. The stuck detector queries `status='running' AND heartbeatAt < now() - 3*interval`.
- Keep RunEvent for **state transitions only** (started, retry, succeeded, failed, parked). Cap history per run, and page the API (`?afterSeq=&limit=200`) with the run page
  loading the last N events.
- Clean-up without locking a hot table: delete in batches (`DELETE FROM "RunEvent" WHERE ctid IN (SELECT ctid … WHERE type='step.heartbeat' LIMIT 10000)`) in a loop with sleeps, then
  let autovacuum reclaim the space. Or, better for the future, partition RunEvent by month and drop partitions. `VACUUM FULL`/`pg_repack` is only needed to return disk to the OS.
- Retention policy: event history beyond N days is archived to object storage (S2 on the ladder).

## Regression test
Executor unit test with fake timers: a runAction that resolves after 60 s emits at most the state-transition events (≤ 3), not ~60. A migration-level check that no
emitter writes a type outside the allowed transition set (a `RunEventType` union that actually includes every emitted type; today `step.retry` isn't in it).

## Postmortem (model)
Impact: the run page was unusable for long relays, +28 GB of disk, checkpoint latency ×7 · Root cause: a periodic signal modelled as append-only history, on a table
whose read path has no bounds · Actions: heartbeat column/lease, paging and caps on history, a batched purge, partitioning + retention, and a review checklist item
("does this write scale with *time*, not with *work*?").
