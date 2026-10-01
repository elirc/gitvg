# Before your first production change to Relay's engine (1 page)

1. **Run it, don't read it.** CI proves the executors with fakes and nothing else. Use `training/lab` (Postgres + Redis + the vendor farm + the real worker) for any engine change,
   and look at *both* sides: `inspect.mts` shows Postgres **and** what the vendors actually received. Until ladder J1 lands, run the worker from `training/base/engine-boots`.
2. **Every `await` in `worker.ts` is a crash point.** For your change, write the table "process dies after line X → state in Postgres / Redis / vendor → what the next delivery does".
   Redelivery after a crash comes from BullMQ's *stalled* check (~30 to 60 s), and `attemptsMade` doesn't count it (incident 003).
3. **Postgres is the truth, and Redis is a hint** (ADR-0002). If your feature stores a fact only in Redis (a timer, a retry count, a dedupe mark), assume it will be lost (incident 002).
4. **A run executes its pinned `RelayVersion`.** Never resolve "latest" in the engine (incident 001). Step ids are the identity of an activity, and they're positional today (M1).
5. **Know each connector's idempotency strategy before you add a retry path.** MailPost, SheetLite and CalendarLite dedupe on `Idempotency-Key`. ChatBox is at-least-once (nothing enforces
   `dedupeWindow`). A new retry, replay or redelivery path must say what happens to a ChatBox step.
6. **Keys are `(runId, stepId)`.** Anything that creates a new Run (replay) gets new keys, so side effects fire again.
7. **Two executors.** A fix in `executeVersioned` probably also belongs in `executeDagVersioned` (they've already drifted: offload, events).
8. **`RunEvent` is forever and unpaged.** Don't write events that scale with time (incident 005). `seq` assignment is racy: never write an event outside `emit` with `seq = count()`.
9. **Unwired code isn't a feature.** `observability/`, `fairness/`, `fanout.ts`, `triggers/` and `sandbox/` are tested libraries with no caller. Don't cite them as protection in a design doc.
10. **Tests you must add** for an engine change: a unit test in the executor style, *and* a lab reproduction script or an integration test gated on `REDIS_URL`/`DATABASE_URL`.
11. **Who gets hurt:** a duplicate here is a real email or chat message to a customer's customer. When in doubt, fail the run loudly. Don't guess.
