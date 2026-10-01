# Reference review: Relay engine (26 findings, ranked by production severity)

Legend: **[AI]** marks a typical old-AI-generated smell (a claimed mechanism with no caller, fake integration, a test that proves a fake,
a hardcoded fallback, docs that describe code that doesn't exist). **[LAB]** means verified by running it in `training/lab` on 2026-09-24.
Everything else is from reading the code at `ae99060` (main).

## P0: the product doesn't do what it says

1. **Neither the API nor the engine can start a run. The queue name is illegal in the locked BullMQ.** [LAB][AI]
   `apps/api/src/queue.ts:16` and `apps/engine/src/worker.ts:25` use `"relay:runs"`. `pnpm-lock.yaml` pins `bullmq@5.79.3`, which throws
   `Queue name cannot contain :` in the `Queue`/`Worker` constructors. The engine crashes on boot, and every `enqueueRun` throws *after*
   `prisma.run.create`, which leaves a `pending` Run behind. None of the 151 tests constructs a real Queue or Worker, so CI is green.
   **Why it matters:** the durable engine has never executed a run with these dependencies. Every claim below about behaviour "in production" is
   about code nobody has run. Fixed minimally on `training/base/engine-boots`. The real fix, with a smoke test, is ladder J1.

2. **ADR-0016 and the stuck-run postmortem describe machinery that isn't wired in.** [AI]
   `CircuitBreaker`, `isStuck` (`observability/breaker.ts`), `EngineMetrics`, `RunTrace`, `TokenBucket`, `pickOrg`/`pickLane`, `executeFanout`,
   `Deduper`, `recoveryRuns` and `reconcile` have **no caller** outside their tests (`grep -rn` them in `apps/engine/src/worker.ts`: zero). There is no
   DLQ and no heartbeat. `docs/postmortems/2026-07-09-vendor-hang-pileup.md` narrates a drill in which "stuck-run detection fired" and "the breaker tripped".
   That drill cannot have run. **Why it matters:** on-call will follow `docs/runbooks/stuck-runs.md` step 1 ("check `EngineMetrics`") during a real
   outage, and the thing it points at doesn't exist.

3. **No timeout on any vendor call.** `packages/connector-sdk/src/http.ts:76` calls `fetch` without an `AbortSignal`, and BullMQ keeps renewing the job
   lock while the promise hangs. A hung vendor holds a worker forever, which is the exact pileup the postmortem says was fixed. See
   [curriculum 14](../../../../opusorganize/apprenticeship/curriculum/14-load-backpressure-timeouts.md). Ladder J3/M2.

4. **Failed runs are never retried by the queue, despite the comment.** `worker.ts:257` says "surface to BullMQ; a retried delivery resumes from
   the last persisted step", but `enqueueRun` (`apps/api/src/queue.ts:30`) sets no `attempts`, so BullMQ's default of 1 applies. A run whose
   vendor was down for longer than the four in-process attempts (about 7 s of backoff, `executor.ts:18-22`) is `failed` for good. Nothing sweeps
   `pending` runs whose enqueue failed (the hooks comment promises "a sweeper can re-enqueue it (S06)"; there isn't one) [AI].

5. **"Safe bulk replay from the DLQ" would duplicate every vendorKey side effect.** ADR-0016 and `docs/runbooks/dlq-triage.md` promise it. But live
   replay (`routes/relays.ts:170`) creates a **new Run id**, and `deriveIdempotencyKey` builds `vendorKey` keys from `${runId}:${stepId}`
   (`idempotency.ts:24`). New run, new key, so MailPost sends again. Replay is only safe for steps whose key doesn't include the run id. [AI]

## P1: durability and idempotency holes

6. **Run-event `seq` is assigned by `count(*)` plus fire-and-forget inserts whose errors are swallowed.** [LAB]
   `worker.ts:85-90` (and 185-188): `seq` starts at `count(*)`, and each `emit` does `void prisma.runEvent.create(...).catch(() => {})`. Any
   other writer (a second delivery, or a status event written from the catch block) collides on `@@unique([runId, seq])`, and the event
   silently vanishes. In the lab, a one-line addition that wrote an event with `seq = count()` from the catch path hit `P2002` on the
   first try, because `count` ran before the in-flight emits landed. The schema comment calls the log "tamper-evident". In fact it's lossy.

7. **A redelivered job can run the same Run on two workers at once. There's no run lease or fencing.** `execute` (`worker.ts:233`) sets
   `status: "running"` unconditionally. If a worker stalls (a CPU-heavy code step, or a GC pause longer than `lockDuration` of 30 s) BullMQ re-delivers,
   and both copies execute. `dedupeWindow` steps then double-fire. The fix is a conditional claim (`UPDATE … WHERE status IN (…) AND lease_expires < now()`)
   plus a fencing token checked on every checkpoint write. See [curriculum 03](../../../../opusorganize/apprenticeship/curriculum/03-concurrency-races.md). Ladder M2.

8. **`dedupeWindow` is declared but never enforced.** `idempotency.ts:28-32` says "enforced engine-side by a short-TTL seen-set". Nothing reads
   `windowMs`, and `Deduper` is only used by tests. ChatBox `post-message` (`connectors/src/chatbox.ts:24`) is at-least-once with **no** dedupe.
   [LAB] A kill during a later step followed by a re-execution of the chat step posts twice (incident 003 shows the mechanism). [AI]

9. **`naturalKey` dedupes across runs forever.** SheetLite's key is `sheetId + sha1(values)` (`connectors/src/sheetlite.ts:28-34`), and the farm's
   idempotency map never expires. Two different runs that log identical rows (two $5 purchases) produce **one** row. The key's scope must be
   "this logical effect". Content alone is the wrong identity when the same content can legitimately happen twice.

10. **Nested config values are never rendered.** [LAB] `renderConfig` (`worker.ts:94-98`) renders only top-level strings. SheetLite `values` is an
    object, so rows land as literal `"{{trigger.email}}"`. Combined with #9, every run after the first dedupes to the same row and **the run
    still reports success**. The lab reproduced this: two `welcome-sheet` runs succeeded, and zero new rows appeared. Ladder J2.

11. **Offloaded outputs live in process memory.** `worker.ts:29` `new MemoryObjectStore()`. On resume in another process, `loadPersistedOutput`
    (`worker.ts:150-153`) gets `null` and returns `{}` **silently**. Downstream templates then throw `ExprRenderError`, or worse, render
    against an empty object. The DAG path (`worker.ts:191-197`) ignores `outputRef` entirely. The ADR-0012 claim ("only the ref lives in Postgres")
    is true, but the blob is gone. [AI]

12. **Positional step ids plus id-keyed checkpoints.** The builder generates ids as `s${steps.length}` (`apps/web/src/app/builder/page.tsx:79`).
    Delete a step and add one, and you get two steps with the same id, so `@@unique([runId, stepId])` makes the second checkpoint overwrite the first,
    and resume skips a step that never ran. Inserting a step renumbers every later step, so the ids stop meaning "the same activity" across
    versions. That's the root of incident 001 and ladder M1.

13. **Step failures leave no trace in the tables.** Only `succeeded` is ever written to `StepRun` (`worker.ts:139-143`). `attempt` is never updated, and there's no
    `step.failed` or `run.failed` event on the versioned paths. The run page (`apps/web/src/app/runs/[id]/page.tsx`) can't answer "which step failed and why?",
    which is the S01 promise ("history exists before the builder does").

14. **The DEK is created lazily with a race.** `apps/engine/src/secrets.ts:9-14` (and the API copy): two first-time writers both see
    `wrappedDek == null`, both generate a DEK, and the last write wins. Tokens sealed with the losing DEK can never be opened again, so the connection is
    silently bricked. Use an `UPDATE … WHERE wrapped_dek IS NULL` and re-read (curriculum 03).

## P1: security (not the lab's focus. Authz is saturated elsewhere, so these are listed once)

15. **`POST /auth/dev-login` is registered unconditionally** (`apps/api/src/auth.ts:53`, `server.ts:38`). Anyone gets an ADMIN session in `demo-org` in production.
16. **`GET /api/runs` and `/api/runs/:id` have no session check** (`routes/runs.ts:9,23`). Every org's run history is readable, including trigger payloads
    (customer emails) and step outputs.
17. **Hardcoded KEK fallback.** `apps/engine/src/env.ts:12` and `apps/api/src/env.ts` default `RELAY_MASTER_KEK` to a well-known value, so a prod deploy
    with a missing env var encrypts every token with a public key and doesn't fail. [AI] (location only; the value is also in `.env.example`.)
18. **Webhook verification re-serializes the parsed body** (`routes/webhooks.ts:35`), so real vendor signatures over the raw bytes won't verify.
    The replay guard is per-process memory (`webhooks.ts:8`), so a replay to another API instance succeeds.

## P2: correctness and operability

19. **DAG relays silently get no trigger binding, and replay/test-run 500 on them.** `routes/relays.ts:107` parses the draft with
    `RelayDefinitionSchema` (the linear shape). A DAG throws, and `catch {}` (`:123`) swallows it. `:167` and `:189` do the same with no catch, so the result is a ZodError, then a 500.
20. **Publish doesn't retire the previous version,** and nothing records which version is live, beyond "highest published number" (`relays.ts:102`).
    There's no concept of an in-flight run's version policy (drain / pin / migrate). Ladder M3.
21. **Retry-After is slept inside the worker** (`executor.ts:70`). A 30 s vendor back-off pins a worker slot, and there are no durable timers at
    all. A "wait 2 days" step is impossible without a new primitive. Ladder M4 and the navigation change request.
22. **Unbounded history in the read path.** `GET /api/runs/:id` loads every event and step with no limit (`routes/runs.ts:26-29`). It's fine at 10
    events, and 3.4 s / 10 MB at 50k (lab, incident 005). There's no retention or archival for `RunEvent`.
23. **Metering is modelled but never written.** `UsageRecord` has a nice idempotent `@@unique([runId, stepId])`, and nothing inserts one. Billing is
    zero. [AI]

## P3: tests and maintainability

24. **The tests prove the design with fakes, not the engine.** `durable.test.ts` hand-builds a keyed vendor and checkpoint map. It never touches
    `worker.ts`, Prisma or BullMQ. That's why #1, #4, #6 and #10 pass CI. A single integration test (ladder J1) that boots the worker against
    Redis and Postgres would have caught four P0/P1s. [AI] "Tests without the thing under test". See [curriculum 05](../../../../opusorganize/apprenticeship/curriculum/05-verify-before-trust.md).
25. **Two near-identical executors.** `executeVersioned` and `executeDagVersioned` duplicate connector resolution, rendering, redaction and checkpointing, and
    they have already drifted (offload in one, not the other; `step.started` in one). Any durability fix has to be made twice.
26. **`executeDagDfs` is dead production code** kept "as the failing oracle" (`dag-exec.ts:24`). Test oracles belong in test files.

## What's genuinely good (say this in an interview too)
- Truth-first ordering: the Run row is written before the enqueue (`routes/hooks.ts:18-28`). Losing Redis loses work, not history.
- Immutable, pinned `RelayVersion` per Run. This is the precondition for deterministic resume, and incident 001 is what happens when you stop using it.
- The idempotency *key derivation* is stable across attempts and resumes (`idempotency.ts`), and the farm genuinely honours it for MailPost,
  SheetLite and CalendarLite. Incident 003 shows emails **not** duplicating while chat does.
- The error taxonomy (`connector-sdk/src/errors.ts`) makes the retry policy a small table (`executor.ts:24-37`).
