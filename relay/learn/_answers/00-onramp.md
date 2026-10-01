# SEALED: Relay on-ramp answers
Don't open this until you've written down your own answers to `learn/00-onramp.md`.

## 1. Truth first, then work
- a) One `Run` row with `status = "pending"` and the trigger payload. No `StepRun`, no `RunEvent`.
- b) 500. The throw from `enqueueRun` (inside `runQueue()`: `new Queue("relay:runs")` fails the BullMQ name check) escapes the handler after the row is committed.
- c) Nothing. The comment at `hooks.ts:14` says "a sweeper can re-enqueue it (S06)", but no sweeper exists (review #4, `training/README.md` "Real bugs on main").
  The pending Run sits there forever. That's the J1 note: "what happens to the `pending` Runs left behind?"
- d) If you enqueued first and the DB write then failed, a job would point at a Run that doesn't exist, and the engine would silently `return` (`worker.ts:236`).
  With truth first, the worst case is a recoverable orphan (a `pending` row) that a sweeper *could* fix. That's the same reasoning as the outbox ([curriculum 01](../../../../opusorganize/apprenticeship/curriculum/01-transactional-outbox.md)).
  Where it falls short: two separate systems still commit at different moments, so you need the sweeper to close the gap.

## 2. Which vendor can recognise a repeat?
| Connector | Strategy | Key for r1/s0 | Header | Who dedupes |
|---|---|---|---|---|
| MailPost | vendorKey | `r1:s0` | `Idempotency-Key` | MailPost (the farm's idempotency store, `vendor-farm/src/vendors/mailpost.ts:24-41`) |
| SheetLite | naturalKey | `<sheetId>:<sha1(values)[0..16]>` (depends on input, not the run) | `Idempotency-Key` | The farm honors the header (`vendors/sheetlite.ts:21-37`). The scope is **across runs**, because the key ignores the run id. That's why J2's un-rendered templates dedupe *different* signups into one row. |
| ChatBox | dedupeWindow | `r1:s0` | **none** (`idempotencyHeader` returns `null`) | **Nobody.** The comment says "engine-enforced", but no seen-set exists anywhere in `worker.ts` (review #8). |
| CalendarLite | vendorKey | `r1:s0` | `Idempotency-Key` | CalendarLite (`vendors/calendarlite.ts:33`) |

If `s0` runs twice for the same run: **only ChatBox posts twice.** MailPost and CalendarLite return their cached result. SheetLite dedupes on content.
This is exactly the signature of incident 003 ("emails fine, chat duplicated"). The warm-up teaches you to read that signature; the incident asks *why* the step ran twice.

## 3. The retry table
- a) `{ retry: true, delayMs: 5000 }` (Retry-After wins)
- b) `{ retry: true, delayMs: 4000 }` (`backoff(3) = 1000 * 2^2`)
- c) `{ retry: false, delayMs: 0 }` (`attempt >= MAX_ATTEMPTS`, 4 ≥ 4)
- d) `{ retry: false, delayMs: 0 }`
- e) `{ retry: false, delayMs: 0 }` (not a `ConnectorError`, so it hits the conservative default at line 25)
- f) The cap is 30,000 ms, first reached at attempt 6 (`2^5 * 1000 = 32,000` → 30,000). But retries only happen for attempts 1–3, so the largest **backoff** actually
  used is 4,000 ms. The real surprise: `retryAfterMs` from a vendor is **not capped at all**. A vendor that says `Retry-After: 86400` makes the worker `sleep` in-process for a day
  while holding the job. That's the problem incident 002's PR tried to solve (parking instead of sleeping), and it did so badly.

## 4. Trace the crash window
- `r.sent` = `["send-email", "post-chat"]`, `completed` = `{0}`, `r2.sent` = `["post-chat"]`.
- The line: `executor.ts:107`, `await deps.persistStep(i, step, output)`. On one side, line 106 (`runWithRetry`) has already produced the side effect at the vendor.
  On the other side, the checkpoint commit hasn't happened yet. A crash between them means the vendor has done it and Relay has no record → resume re-runs the step.
  Resume alone *narrows* the window to one step. Only a key that travels with the side effect *closes* it (`durable.test.ts`, [curriculum 18](../../../../opusorganize/apprenticeship/curriculum/18-durable-execution.md)).

## 5. Does the flagship test prove the real system?
- a) That **if** a step's vendor dedupes on a stable `(runId, stepId)` key, a crash between the side effect and the checkpoint doesn't duplicate the effect on resume.
- b) The test hard-codes `{ strategy: "vendorKey" }` for *every* step, including `post-chat`. The real ChatBox declares `dedupeWindow` (`chatbox.ts:24`), sends no header,
  and nothing enforces the window. So in the real system a crash in `post-chat`'s window **does** duplicate the message. The test uses a stand-in vendor
  that is stronger than the real one.
- c) For example: `"a vendorKey vendor makes the ugly-window crash harmless (ChatBox is dedupeWindow: NOT covered)"`. Or make the test read the strategy from the real registry
  (`buildRegistry().get("chatbox")`) so it fails, and file review #8.
- Lesson ([curriculum 05](../../../../opusorganize/apprenticeship/curriculum/05-verify-before-trust.md)): check what a test's fakes *assume*, not just its name.

## 6. Awaited vs fire-and-forget
- a) It's swallowed by `.catch(() => {})`. There's no log, no metric and no retry, so the event is simply missing from history.
- b) Both deliveries read `count = N` at line 85. Delivery A inserts `seq = N`. Delivery B inserts `seq = N`, which violates `@@unique([runId, seq])` (Prisma `P2002`), and `.catch(() => {})`
  swallows it. B's event is gone. (Also: every later event from B collides with one of A's, so B's whole story vanishes.) Review #6 proved this in the lab, and it crashed incident 002's first draft.
- c) Any of these works: a per-run counter on `Run` bumped with `UPDATE "Run" SET "eventSeq" = "eventSeq" + 1 WHERE id = $1 RETURNING "eventSeq"`; a DB identity/bigserial
  column as the order key (ordering *across* the table, not per run); awaiting inserts and retrying on P2002 with `max(seq) + 1` inside a transaction; or making sure
  only one executor exists per run (ladder M2's lease + fencing), so the in-memory counter is safe again.

## 7. Characterization test (a reference version)
```ts
it("characterization: a join with one halted parent and one live parent STILL runs", async () => {
  const dag: DagDefinition = {
    nodes: [
      { id: "trigger", type: "trigger" },
      { id: "F", type: "filter", condition: { op: "compare", left: "trigger.amount", cmp: "gt", right: 100 } },
      { id: "B", type: "action" },
      { id: "D", type: "action" },
    ],
    edges: [
      { from: "trigger", to: "F" }, { from: "trigger", to: "B" },
      { from: "F", to: "D" }, { from: "B", to: "D" },
    ],
  };
  const { calls, deps } = counter();
  deps.runNode = async (n) => (calls.push(n.id), n.id === "trigger" ? { amount: 50 } : { id: n.id });
  const out = await executeDagTopo(dag, deps);
  expect(calls).toEqual(["trigger", "B", "D"]);  // F is evaluated inline, never via runNode. D runs.
  expect(out.F).toEqual({ pass: false });
});
```
- D **runs**: `dag-exec.ts:63` halts a node only when **every** parent is halted. That's OR-join semantics.
- `calls` order depends on `topoOrder`. If yours comes out as `["trigger","B","D"]` in a different order, assert with `toContain` plus a length check, and note it.
- Whether OR-join is *right* is a product question ("run the Slack alert if either branch fired?"). A characterization test records current behaviour so a
  refactor can't change it silently ([curriculum 04](../../../../opusorganize/apprenticeship/curriculum/04-characterization-tests.md)).

## 8. Every write, in order (2-step linear run, one delivery)
| # | Write | Table | Awaited? |
|---|---|---|---|
| 1 | `run.update` status `running`, `startedAt` | Run | awaited (`worker.ts:237`) |
| 2 | first run for the org only: `organization.update` with the wrapped DEK | Organization | awaited (`secrets.ts:13`; it's lazy, so there's a race on the first two concurrent runs, see review) |
| 3 | `run.started` | RunEvent | **fire-and-forget** (`worker.ts:169` → `emit`) |
| 4 | `step.started` s0 | RunEvent | fire-and-forget |
| 5 | `stepRun.upsert` s0 succeeded (+ key, `committedAt`) | StepRun | awaited (`persistStep`, line 139) |
| 6 | `step.succeeded` s0 | RunEvent | fire-and-forget |
| 7–9 | same three for s1 | RunEvent / StepRun / RunEvent | as above |
| 10 | `run.succeeded` | RunEvent | fire-and-forget |
| 11 | `run.update` status `succeeded`, `finishedAt` | Run | awaited (line 254) |
(Reads in between: `run.findUnique`, `connection.findMany`, `runEvent.count`, `stepRun.findMany` for the resume set. The last one runs *before* `run.started` is emitted.)

**Killed right after s1's vendor call returns:** Run = `running`, StepRun `s0` = succeeded, **no row for `s1`**, events up to `step.started s1` (maybe fewer, since they're fire-and-forget).
BullMQ's lock expires → the stalled checker moves the job back to wait (about 30–60 s, `lockDuration` + `stalledInterval`) → the next delivery sets `running` again, loads `done = {s0}`,
rehydrates s0's output without calling MailPost, and **re-executes s1** with the same key `runId:s1`. Whether that duplicates depends on s1's connector (exercise 2).
On `main` none of this happens, because the worker never starts (J1). You see it on `training/base/engine-boots`.
