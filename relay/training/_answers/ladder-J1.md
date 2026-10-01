# J1: reference answer

## Explain-before-touching (reference)
1. API process: `prisma.run.create` (Postgres, the truth) → `Queue.add` (Redis `bull:<name>:*`, the work). Engine process: `Worker` blocks on Redis, gets `{runId}`, then reads the Run, Version and
   Connections from Postgres, calls vendors over HTTP, and writes StepRun/RunEvent/Run to Postgres. The queue name is the only contract between the two processes, and it was two literals.
2. `executor.test.ts`, `durable.test.ts` and `dag-exec.test.ts` call `executeRun`/`executeDagTopo` with injected fakes. `server.test.ts` only hits `/health`. **Nothing imports `worker.ts` or
   calls `enqueueRun`.** They prove the algorithm, not the product (review #24).
3. `packages/shared` (already a dependency of both; it's source-only, `main: ./src/index.ts`, so no build step is added). Export `RUN_QUEUE = "relay-runs"`. Cost: one more thing in a
   package whose job is domain vocabulary. Acceptable, because the queue name *is* cross-process vocabulary.
4. If Redis is down or throws (as here), the Run exists as `pending` forever. There's no sweeper (review #4). The API returns 500 even though the Run was recorded, so a client retry
   creates a **second** Run. That's a duplicate-trigger path worth its own ticket (return 202 with the runId plus a sweeper, or put an idempotency key on the hook).
5. Smallest: construct `Queue`/`Worker` with the shared name (catches this exact class of bug and needs no Redis, because BullMQ validates the name in the constructor. Use
   `connection: { lazyConnect: true }` or `new IORedis({ lazyConnect: true })` and close it). It does *not* prove that enqueue → execute works end to end. That's the gated integration test.

## Reference change (small)
```ts
// packages/shared/src/queue.ts
/** The BullMQ queue between apps/api (producer) and apps/engine (consumer). No ':' (BullMQ ≥ 5 rejects it). */
export const RUN_QUEUE = "relay-runs";
```
`apps/api/src/queue.ts` and `apps/engine/src/worker.ts` import it (`training/base/engine-boots` shows the minimal rename, which has no shared constant and no test).

```ts
// packages/shared/src/queue.test.ts: no Redis needed
import { Queue } from "bullmq"; // add bullmq as a devDependency of @relay/shared, or put this test in apps/engine
it("the run queue name is constructible by the locked BullMQ", async () => {
  const q = new Queue(RUN_QUEUE, { connection: { host: "127.0.0.1", port: 1, lazyConnect: true } });
  await q.close();
});
```
Integration (`apps/engine/src/worker.int.test.ts`, `describe.skipIf(!process.env.REDIS_URL || !process.env.DATABASE_URL)`): refactor `worker.ts` so `execute` and `startWorker()` are
exported and the module has no side effects at import time (today it starts a Worker on import, which is why it's untestable). Then boot `buildVendorFarm()` on a random port, seed an
org, a connection and a one-step MailPost relay (the lab's `seed.mts` shows how), enqueue, and poll until `status='succeeded'` (timeout 10 s).

## Grading
- Pass: they spotted that the worker module can't be imported without starting a worker, *and* proposed making it importable. That's the real testability fix.
- Common miss: fixing only one of the two literals, or adding the test to `apps/api` only.
