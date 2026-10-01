# Incident 003: sealed answer (checkpoint read skipped on redelivery)

## Root cause
PR #93 only loads checkpoints when `job.attemptsMade > 0`. But a job whose worker was **killed** isn't a *failed attempt*. BullMQ's stalled-job checker
(default `lockDuration` 30 s, `stalledInterval` 30 s, `maxStalledCount` 1) moves it back to `wait` and increments the **stalled counter** (`stc` in the job hash,
`moveStalledJobsToWait` Lua), and **not** `attemptsMade`. And because `enqueueRun` sets no `attempts`, `attemptsMade` is 0 on *every* delivery. So the redelivered
run skipped the checkpoint read and re-executed every step from `s0`:

- `s0` MailPost: same key `runId:s0` → MailPost's idempotency store returned the cached `em_1` → **no second email**.
- `s1` ChatBox: strategy `dedupeWindow`, which sends **no key**, and the engine never enforces the window (review #8) → **second post**.
- `s2` CalendarLite: key `runId:s2`. The first call had actually landed (the farm finished the request after the worker died), so the retry was deduped.

Last month the same rotation was harmless because main reads checkpoints on every delivery. Lab (2026-09-24): kill during `s2` → `emails=1 chat=2 calendar=1` on the
incident branch, and `emails=1 chat=1 calendar=1` on `training/base/engine-boots`.

Q4: from Relay's data alone you **can't** know whether the calendar event was created. There's no StepRun for `s2`, only `step.started`. That's exactly why the key has to travel
with the side effect ([curriculum 02](../../../../opusorganize/apprenticeship/curriculum/02-idempotency.md)).

## Diagnostic path
1. The events show a second `run.started` with `s0` executing again → resume didn't skip completed steps. Checkpoints existed (StepRun rows at 03:10:41), so the *read* is the suspect.
2. The mixed evidence (email fine, chat duplicated) tells you the vendor-side keys were stable. The engine re-executed, and only the key-less step showed it.
3. Check the delivery metadata in Redis: `HMGET bull:relay-runs:<jobId> stc atm ats`. The lab showed `stc=1` (stalled once) and `ats=2` (processing started twice).
   `atm` reads 1 *after* completion, because BullMQ 5 increments `attemptsMade` when a job **finishes**. So while the redelivery was running it was 0. The job stalled; it wasn't retried.
   (`job.attemptsStarted > 1` or `job.stalledCounter` would have been the "redelivered" signal, but see the fix: don't use queue metadata for this at all.)
4. Diff: the only change to resume is the `attemptsMade` gate.

## Fix
- Revert the gate. Resume must **always** consult checkpoints. They're the source of truth, and the delivery count is queue metadata that can lie (stall, manual
  re-enqueue, replay, Redis restore). The "one query saved" is a primary-key lookup on `(runId)`, which is worth ~1 ms.
- If the query really matters, derive "is this a resume?" from **Postgres** (`run.startedAt IS NOT NULL`), which the Run row already tracks.
- Separately: enforce `dedupeWindow` (review #8), or honestly mark ChatBox steps as at-least-once in the UI.

## Regression test
Engine-level, with a fake job: `execute({ data: {runId}, attemptsMade: 0 })` twice against a Prisma test DB (or an injected checkpoint store) where the first call crashes
after `s1`. Assert the second call executes only `s2`. Better still, an integration test that SIGKILLs a real worker child process (the lab procedure, automated with a 2 s
`lockDuration`/`stalledInterval` so it runs in < 10 s).

## Postmortem (model)
Impact 57 duplicate chat posts (customer-visible) · Trigger: hard kill during node rotation · Root cause: resume gated on a queue retry counter that stalled
deliveries don't increment · Why missed: tests fake the worker; reviewers assumed "redelivery = retry" · Actions: revert, resume keyed on Postgres state, a
crash-and-resume integration test in CI, and enforce or label dedupeWindow.
