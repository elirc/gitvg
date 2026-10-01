# Interview technical questions: model answers (short; say the mechanism, cite the file)

1. The Run is created, the enqueue fails → 500 → the vendor retries → a **second Run** for the same event (plus the first stuck `pending`). Fix: dedupe on the vendor's event id
   (`Run.triggerDedupeKey UNIQUE`, from the connector's `dedupeKey`), return 202 once the Run exists (enqueue failures are recovered by a pending-run sweeper), `INSERT … ON CONFLICT DO NOTHING RETURNING`.
2. `POST /runs/:id/retry` (same logical run: copies checkpoints, reuses the original key namespace, skips done steps, optionally on a new version with a dry-run) vs `POST /relays/:id/run
   {trigger}` (new logical run: new keys, everything fires). Today's live replay = the second, labelled as the first (review #5).
3. `GET /runs/:id` → the run + steps + `events: last 200` + `nextCursor`. `GET /runs/:id/events?beforeSeq=&limit=`. The page loads the summary and the latest events, then lazy-loads history.
4. Worker A: count = 5, emits seq 5, 6 (in flight). The catch-path writer counts 5 (the inserts haven't landed) → inserts seq 5 → one of them hits P2002 → swallowed (lab-proven). Correct: a
   per-run counter column incremented atomically (`UPDATE "Run" SET next_seq = next_seq + 1 RETURNING next_seq`), or a global identity/bigserial with `(runId, id)` ordering, and awaited inserts.
5. `UPDATE "Run" SET "leaseOwner"=$w, "leaseExpiresAt"=now()+'30s', fence=fence+1 WHERE id=$r AND ("leaseExpiresAt" IS NULL OR "leaseExpiresAt"<now()) RETURNING fence`. SELECT-then-UPDATE races:
   both read "free", and both write. See curriculum 03.
6. Positional ids get reused after a delete+add → two steps share a checkpoint row. Inserted steps shift ids → an id no longer names the same activity across versions (incident 001).
7. Monthly partitions on `at`, archive to object storage, drop old partitions. Transitions-only events. A single big DELETE holds locks for a long time, bloats WAL, and replicas lag. Use batched deletes by ctid/PK, or drop partitions.
8. Our DB and the vendor commit at different instants. A crash after the vendor ack and before our checkpoint leaves "unknown". Only a key sent *with* the effect lets the vendor dedupe the retry (ADR-0009).
9. vendorKey: the vendor enforces it, per `(run, step)` (safe until a new runId). naturalKey: the vendor enforces it (the farm does), per *content forever*, so legit repeats vanish (review #9).
   dedupeWindow: supposedly the engine, per window. Not enforced at all, so at-least-once.
10. The lock expires (30 s lockDuration), the stalled checker (every 30 s) moves the job back to wait and increments `stc` (maxStalledCount 1), and another worker picks it up: ~30 to 60 s. `attemptsMade`
    stays 0 during the redelivery (it increments on finish). `attemptsStarted` is 2. The resume must use Postgres checkpoints (incident 003).
11. Executing a non-pinned version (incident 001). Positional or duplicate step ids. Rehydrating `{}` for a lost offloaded blob (`MemoryObjectStore`). Connector code changes between attempts.
    Template scope differences between the linear and DAG engines.
12. A process timer dies with the process and pins a worker. A delayed job lives only in Redis (a flush loses it), and dedupe ids can swallow it (incident 002). You need a Postgres Timer + a poller +
    idempotent wake + a sweeper for overdue timers.
13. On the Run row, incremented in the same UPDATE as the status change (or let BullMQ's own `attempts` count retries of *one* job). Incident 004 kept the count on the message and created a new message each time.
14. They only exercise pure functions with fakes. Nothing constructs a Queue/Worker. The smallest check is constructing `new Queue(RUN_QUEUE)` with a lazy connection. Next: an enqueue → worker → `succeeded`
    integration test against Redis + Postgres + the in-process farm (gated on env).
15. Spawn the worker as a child process against the lab infra with a short `lockDuration`/`stalledInterval`, use vendor-farm latency on step 2, SIGKILL after step 1's checkpoint, restart,
    and assert on the **vendor-side** counts (not only on Relay's tables).
16. Poll a small endpoint (status + last seq) every 2 to 5 s with backoff when hidden. Fetch only events after the last seq. Keep events in a keyed store and virtualize the list. Stop polling on terminal status.
17. On the server at creation (or a client-generated UUID that the server validates for uniqueness), never derived from position. Resume and keys are keyed by id, so identity must be stable across edits and versions.
18. The engine encrypts every token with a publicly known key and nothing fails. Boot must fail if the value is absent or equals the dev default when `NODE_ENV=production` (validate in the env schema).
19. Treat docs as claims. Verify with `grep` for the caller and a quick lab test. Write the incident timeline from facts. Afterwards: ADR "Status" must link to the wiring commit, and postmortems must
    cite the dashboards they used.
20. (a) The oldest `pending`/`waiting` run past its wake time > 5 min (`Run` + `Timer` query) → incident 002 and lost enqueues. (b) The same run started > 20×/h (RunEvent `run.started` count) → incident 004.
    (c) RunEvent rows/min per type, and `GET /runs/:id` payload p95 → incident 005. Bonus: vendor-side duplicate-key hits per connector → incidents 001/003.
