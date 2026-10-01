# Change request "Delay step": reference placement

## Where it belongs
- **Definition:** `packages/shared/src/relay-def.ts`: the step union gets `{ id, type: "delay", durationMs? , until?: "{{trigger.date}}" }` (discriminated union, additive; old steps
  default to `type: "action"`). `dag.ts`: a `delay` node type. `validateDag`: bounds (1 min to 30 days) and parseable `until`.
- **API:** draft validation in `routes/relays.ts` (422 on bounds). `planRun` shows "waits until …" in dry-run/test-run.
- **Builder:** `apps/web/src/app/builder/page.tsx`: a Delay step form. The run page shows "waiting until Tue 10:00".
- **Engine:** `executor.ts` (and `dag-exec.ts`): on reaching an uncheckpointed delay step, compute `fireAt` once, **record it**, schedule the Timer, and throw/return a `Suspended` signal.
  `worker.ts` marks the Run `waiting_timer` and **acks the job** (no worker is held). On wake, resume skips completed steps. The delay step's checkpoint is written when the timer has fired
  (`output: {scheduledFor, firedAt}`).
- **New:** a `Timer` table + a poller (M4), and a `waiting_timer` status in `packages/shared/src/run.ts`.

## Data
`Timer(id, kind='run_wake', runId, stepId, fireAt, firedAt, dedupeKey UNIQUE = runId:stepId)` + a partial index on unfired timers. `Run.status` gets new values (a string column, no enum
migration). Expand-only.

## Semantics and failure windows
- `fireAt` is computed **once** and stored with the Timer. A resume must *read* it, not recompute it (otherwise every redelivery extends the delay, which is a determinism bug).
- Worker dies after inserting the Timer, before marking the Run waiting → the resume finds the Timer by `dedupeKey` (insert `ON CONFLICT DO NOTHING`, then read), so it's still waiting. Idempotent.
- Redis flushed during the wait → irrelevant. The Timer is in Postgres, and the poller enqueues after the wake.
- v2 published during the wait → the run stays pinned to its version (M3). The wake resumes v1.
- The wake fires twice (two pollers, or a lost ack) → `SKIP LOCKED` + `firedAt` guard + the run lease (M2) → one execution.
- The outage ended after `fireAt` → the poller fires overdue timers immediately (with a per-org rate cap so 50k overdue delays don't stampede: the misfire question again).

## Tests
Unit: the executor suspends at a delay and resumes past it. `fireAt` is stable across two deliveries. Integration: the poller with a fake clock (Postgres) and two pollers racing. Lab: a
`welcome` relay with a 60 s delay: kill the worker during the wait, flush Redis (`redis-cli FLUSHALL`), restart → the tips email is still sent exactly once.

## Refuse in v1
"Wait until a condition" (polling a vendor), a business-hours calendar, and editing a running delay. Each needs signals or state migration (S1/S2) and would ship half-durable.
