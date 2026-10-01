# S1: reference design + rubric (onboarding with approval and compensation)

## Primitives
- **`wait-until`**: a node type `{type:"wait", until: "{{trigger.startDate}}"}`. Executing it = insert `Timer(kind=run_wake, fireAt, dedupeKey=runId:nodeId)` + set `Run.status='waiting_timer'`
  + **release the lease and the worker**. The checkpoint for the wait node is written when the timer fires (output `{firedAt}`), so resume after the wake skips it.
- **`wait-for-signal`**: `{type:"signal", name:"manager_approval", timeoutMs, reminders:[24h], escalate:[48h]}`. Creates a `Signal` row:
  `Signal(id, runId, nodeId, name, correlationToken UNIQUE, status open|received|expired, payload, receivedAt)` plus the Timers for reminder, escalation and timeout
  (dedupe keys `runId:nodeId:reminder1`, …). Status `waiting_signal`.

## Approval endpoint
`GET /signals/:token/approve` renders a confirm page. **The POST does the action** (email-client prefetch only does GETs). The token is 256-bit random, stored hashed, single-use, and expires at the timeout.
Delivery: `UPDATE "Signal" SET status='received', payload=$1, "receivedAt"=now() WHERE "tokenHash"=$h AND status='open' RETURNING runId`. **Only the row that flips wins** (idempotent; a
double click → the second update returns 0 rows → "already recorded"). Then in the same tx: `Run.status='pending'`, cancel the reminder/escalation Timers, and enqueue after commit. A late signal (the status is
`expired` or the run was compensated) → 409 with a human message, and an audit event. Never a silent 200.

## Compensation (saga)
- Connector actions declare `compensate: { action: "cancel-event", input: (fwdInput, fwdOutput) => … }` next to `idempotency`. Compensation is **reviewed like a type signature** (the SPEC's delta #1 rule).
- The undo list = `StepRun` rows with `status='succeeded'` for the run, in **reverse completion order**. Nothing new to record, because checkpoints are the saga log.
- Each compensation is itself a checkpointed step (`StepRun.stepId = "compensate:" + fwdStepId`) with its own key (`runId:compensate:fwdStepId`), so a crash mid-compensation resumes.
- A compensation that fails after its retry budget → the run goes to `compensation_failed` + a human queue (an ops task with a runbook). **Never loop** (incident 004).
- Non-compensatable effects (the welcome email, a ChatBox post) → declared `compensate: "apology"` or `none` and listed in the builder, so the product is honest about it.

## Versioning 35-day runs
Pin (M3). A relay change that must reach waiting runs → an explicit migration with a step mapping and a dry-run. Or patch markers for additive changes. Builders see "214 runs waiting on
v3; they will continue on v3".

## Observability
Statuses: `waiting_timer`, `waiting_signal`, `compensating`, `compensation_failed`, `needs_attention`. SLOs: approvals overdue (count by org), compensation failures (page), overdue Timers
(`fireAt < now()-60s AND firedAt IS NULL`, page). The run page shows a timeline with the next scheduled action ("reminder at Tue 09:00").

## Failure windows (sample of the table they should produce)
| Die after… | State | Recovery |
|---|---|---|
| calendar event created, before checkpoint | vendor has it, StepRun missing | resume → same key → vendor dedupes |
| signal row flipped, before enqueue | Run pending, no job | pending-run sweeper |
| timer marked fired, before Run update | the same tx, so impossible (that's why it's one tx) | — |
| a compensation call succeeded, before checkpoint | cancel retried with the same key → the vendor must dedupe **cancels** too (check CalendarLite) | if not, the connector must treat "already cancelled" as success |

## Rubric (score each 0 to 2)
Signals are idempotent and auth'd (prefetch-safe) · timers in Postgres with dedupe keys · compensation derived from checkpoints, in reverse, itself durable · a bounded failure path for
compensation · honest handling of non-compensatable steps · version policy for month-long runs · workers are never held while waiting · the failure-window table is complete.
**12+/16 = senior-ready.**
