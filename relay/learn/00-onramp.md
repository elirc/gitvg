# Relay on-ramp: 8 warm-ups before the real tickets

Do these **before** `training/ladder/J1` and the incidents. Each one takes 10–25 minutes and uses Relay's own code.
Write your answer down first, and only then check `learn/_answers/00-onramp.md`.
Exercises 1–3 need only the source. Exercises 4–8 are best done after `pnpm install` (see `learn/README.md`), but you can still answer them by reading.

---

## 1. Truth first, then work (read and predict)
Read `apps/api/src/routes/hooks.ts:18-29` and `apps/api/src/queue.ts`.
On `main`, `enqueueRun` throws (the BullMQ queue-name bug).
- a) What rows exist in Postgres after one `POST /hooks/demo`?
- b) What HTTP status does the caller get?
- c) Is anything in the codebase going to pick that run up later? Search for "sweeper" and check whether anything actually implements one.
- d) Why did the author put `prisma.run.create` **before** `enqueueRun` and not after?

## 2. Which vendor can recognise a repeat? (predict)
`apps/engine/src/idempotency.ts` plus the four `idempotency:` blocks in `packages/connectors/src/{mailpost,sheetlite,chatbox,calendarlite}.ts`.
For run id `r1` and step id `s0`, fill in this table:

| Connector | Strategy | `deriveIdempotencyKey(...)` returns | Header sent (`idempotencyHeader`) | Who dedupes a repeated call? |
|---|---|---|---|---|
| MailPost | | | | |
| SheetLite | | | | |
| ChatBox | | | | |
| CalendarLite | | | | |

Then: if the worker executes step `s0` twice for the same run, which vendors' side effects happen twice?

## 3. The retry table (predict)
`apps/engine/src/executor.ts:18-37`. Predict `retryPolicy(error, attempt)` for each case:
- a) `ConnectorError("RateLimited", "x", 5000)`, attempt 1
- b) `ConnectorError("RateLimited", "x")` (no Retry-After), attempt 3
- c) `ConnectorError("VendorDown", "500")`, attempt 4
- d) `ConnectorError("AuthFailed", "401")`, attempt 1
- e) a plain `new Error("Invalid email")` (for example what a zod `parse` failure turns into), attempt 1
- f) What is the longest delay the backoff can ever produce, and at which attempt is it first reached (if ever, given `MAX_ATTEMPTS`)?

## 4. Trace the crash window (predict, then run)
`apps/engine/src/executor.test.ts`, the test "PARTIAL FIX (resume from last persisted) narrows the window".
Without running it, write down: `r.sent` after the first `executeRun`, the contents of `completed` after the crash, and `r2.sent` after the resume.
Then point at the exact line in `executor.ts` where a crash causes a duplicate, and name the two things that happen on either side of it.
Run `pnpm --filter @relay/engine exec vitest run executor` and compare with your predictions.

## 5. Does the flagship test prove the real system? (verify-before-trust)
`apps/engine/src/durable.test.ts` says a crash "in the ugly window" does **not** duplicate `post-chat`.
Look at which strategy the test's `runAction` passes to `deriveIdempotencyKey`, then open `packages/connectors/src/chatbox.ts`.
- a) What does the test prove?
- b) What does it **not** prove about Relay's real ChatBox step?
- c) Rewrite the test's name so that it doesn't overclaim.

## 6. Awaited vs fire-and-forget (read and explain)
`apps/engine/src/worker.ts:83-91` (the `emit` function) and the schema's `RunEvent` model (`@@unique([runId, seq])`).
- a) `emit` isn't `async` and doesn't await the insert. What happens to an insert that fails?
- b) Two deliveries of the same run execute at the same time (a stalled job gets redelivered while the first worker is still alive). Both run line 85. Write the interleaving that makes an event disappear, and say where the error goes.
- c) Name one other way `seq` could be assigned so that this can't happen (it doesn't have to be the best way).

## 7. Write one characterization test (hands on)
`apps/engine/src/dag-exec.ts:47-84` and `dag-exec.test.ts`. The existing tests cover a diamond, a cycle and a filter that halts a linear branch.
Nobody has pinned down what happens at a **join with one halted parent and one live parent**: trigger → filter F (fails) → D, and trigger → action B → D.
Write a test in `dag-exec.test.ts` that asserts **what the code currently does** (don't decide what it *should* do). Record which nodes `runNode` was called for.
Before you run it, predict whether D runs. Then run `pnpm --filter @relay/engine exec vitest run dag-exec`.

## 8. Every write, in order (read and list)
For a **2-step linear** relay run delivered once and succeeding, read `worker.ts:71-172` and `233-259` and list every Postgres write in order.
For each write, mark it **awaited** or **fire-and-forget**, and name the table.
Then answer: if the process is SIGKILLed right after step 2's vendor call returns, what does the database say about the run, and what will the next delivery do?
