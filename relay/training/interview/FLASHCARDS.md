# Flashcards (24). Each one is tied to a file or an incident in this repo

| # | Front | Back |
|---|---|---|
| 1 | What does Relay store in Postgres vs Redis? | Postgres: Run/StepRun/RunEvent (truth). Redis: `{runId}` jobs (work). ADR-0002, `queue.ts` comment. |
| 2 | Why did the engine never boot on locked deps? | `"relay:runs"`: BullMQ 5.79 rejects `:` in queue names. `queue.ts:16`, `worker.ts:25`. |
| 3 | What is a Relay checkpoint? | A `StepRun` row with `status=succeeded` + output/outputRef + idempotencyKey. `worker.ts:139-143`. |
| 4 | How does resume decide what to skip? | Steps whose **id** has a succeeded StepRun (`worker.ts:162-167`). |
| 5 | The vendorKey key format? | `${runId}:${stepId}`, `idempotency.ts:24`. Stable across attempts and resumes, new on replay. |
| 6 | Who enforces `dedupeWindow`? | Nobody. It's declared (`chatbox.ts:24`), never enforced (review #8). |
| 7 | What's wrong with SheetLite's naturalKey? | Content-only identity, so identical rows from different runs dedupe forever (review #9). |
| 8 | Why did J2's sheet rows vanish? | Nested config isn't rendered, so the literal templates hash to the same naturalKey on every run. |
| 9 | Stalled vs failed in BullMQ? | Stalled = lock expired (crash), requeued, `stc++`, `attemptsMade` unchanged. Failed = the processor threw. Incident 003. |
| 10 | Default BullMQ `attempts` for `enqueueRun`? | 1, so failed runs are never retried (`queue.ts:30`, review #4). |
| 11 | Incident 001 in one line | Resuming on the latest version + positional ids → "s1" meant a different step → a duplicate welcome email. |
| 12 | Incident 002 in one line | A wake-up job with `jobId: runId` added while that job was active → no-op → the run waits forever. |
| 13 | Incident 004 in one line | Retry budget = `job.attemptsMade + 1` on a brand-new job → always 1 → infinite loop on a zod error. |
| 14 | Incident 005 in one line | Heartbeats written as RunEvent rows: history scales with time; the run page is 3.4 s at 50k events. |
| 15 | Where should liveness live? | A lease/heartbeat column (or a Redis TTL), updated in place. Not append-only history. |
| 16 | The fencing token, in Relay terms | `Run.fence` incremented on claim; every checkpoint write has `WHERE fence = $mine` (M2). |
| 17 | Drift-free schedule formula | `fireAt(k) = anchor + stagger + k·interval`, and `k` is the dedupe key (M4). |
| 18 | `misfirePolicy` values and effect | `skip` → 0 catch-up runs, `runOnce` → 1 (`triggers/schedule.ts` `recoveryRuns`). Stored, not wired. |
| 19 | Why is live replay unsafe for "retry my failed run"? | New runId → new vendorKey keys → the vendor re-sends every step (review #5). |
| 20 | What does `MemoryObjectStore` break? | Offloaded outputs vanish on process restart; resume rehydrates `{}` silently (review #11). |
| 21 | Why is `seq = count(*)` wrong? | In-flight fire-and-forget inserts + other writers → a P2002 collision → the event is swallowed (review #6, lab-proven). |
| 22 | Linear vs DAG template scope | Linear: `steps[i].output`; DAG: `{nodeId: output}`. `linearToDag` doesn't rewrite templates (S2). |
| 23 | Which ADR-0016 parts are wired? | None: breaker, isStuck, metrics and DLQ have no caller in `worker.ts` (review #2). |
| 24 | Checkpoints vs event replay, one trade-off each | Checkpoints: simple, but can't *detect* non-determinism. Event replay: detects it, but constrains all code and grows history. |
