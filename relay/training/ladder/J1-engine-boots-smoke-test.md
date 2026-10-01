# J1: The engine doesn't boot. Fix it and add the test that would have caught it

**Context.** `pnpm test` shows 151 green tests. But `tsx apps/engine/src/worker.ts` crashes on start, and `POST /api/relays/:id/run` returns 500 *after* creating a Run
(try it with `training/lab`, following `lab/README.md` steps 1 to 3 on `main`). Nothing in CI constructs a real BullMQ `Queue` or `Worker`.

**Ticket (from the lead).** "Relay can't execute anything on current deps. Make the API enqueue and the engine consume again, and add one automated check so a
dependency bump can never silently break the queue path again. Keep it small, and don't touch the executor."

**Constraints**
- The queue name must be defined **once** and shared by `apps/api/src/queue.ts` and `apps/engine/src/worker.ts` (today they're two string literals).
- The new test must run in CI without Docker. If Redis isn't available, it's skipped *visibly* (not silently passing).
- Don't upgrade or downgrade BullMQ.

**Definition of done**
- [ ] The engine boots against the lab Redis, and a lab `seed.mts --runs 1` run reaches `succeeded` on **main** (no `--root`).
- [ ] A shared constant (where? justify) plus a unit test that constructs `new Queue(RUN_QUEUE, …)` with a lazy/unconnected client, or an integration test gated on `REDIS_URL`.
- [ ] One integration test (gated on `REDIS_URL` and `DATABASE_URL`) that enqueues a run for a one-step relay against the in-process vendor farm and asserts `succeeded`.
- [ ] A note in the PR: what happens to the `pending` Runs left behind by the failed enqueues? (Don't fix it here. File it.)

**Explain before touching** (write the answers first)
1. Which two processes and which shared store are involved in "start a run"? Draw the arrows, with the Postgres writes and the Redis writes labelled.
2. Why did 151 tests pass? Name the test files that *look* like they test execution, and say what they actually exercise.
3. Where should a constant shared by `apps/api` and `apps/engine` live in this monorepo (look at `packages/`), and what does that cost in build and dependency terms?
4. What can fail between `prisma.run.create` and `enqueueRun` (`routes/hooks.ts:18-28`)? What's the state afterwards?
5. What is the smallest test that proves "the queue path works"? What is it *not* proving?

<details><summary>Hints</summary>

- Read `Queue name cannot contain :` in `node_modules/.pnpm/bullmq@5.79.3/.../classes/queue-base.js`.
- `packages/shared` is already a dependency of both apps.
- vitest: `describe.skipIf(!process.env.REDIS_URL)`. Print a skip reason.
</details>

Answer: `../_answers/ladder-J1.md`
