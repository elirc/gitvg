# Incident 004: sealed answer (poison run, infinite retry)

## Root cause
PR #95 computes `attempt = job.attemptsMade + 1` and re-enqueues the run as a **new job** (`retryQueue.add` with no attempts). Every new job starts at
`attemptsMade = 0`, so `attempt` is always 1, `attempt < MAX_RUN_ATTEMPTS` is always true, and the backoff is always `2_000 * 2^0 = 2 s`. The budget lives on the
**message**, and each retry mints a new message. Nothing ever stops.

The poison is a trigger whose `email` fails the MailPost action's zod schema (`action.input.parse`, `worker.ts` `runAction`). That is **deterministic**: the same input
fails the same way forever. The PR only treats `AuthFailed` as final, so a `ZodError` (and `ExprRenderError`, "unknown action", "no healthy connection") becomes
"retriable". Every loop also writes `run.started` + `step.started` events and flips the Run status, which explains the RunEvent growth and the queue-wait regression for
everyone else.

Lab (2026-09-24): an invalid email → 29 "attempt 1 failed" lines and 56 events for that one run in ~55 s. Job id counter 40. It never reaches `failed`.

## Classification (Q2)
| Error | Where | Retry the step (in-process) | Retry the run (later) | Fail → human |
|---|---|---|---|---|
| `ConnectorError RateLimited` | vendor 429 | yes (Retry-After) | yes if long (park, not sleep) | after the budget |
| `ConnectorError VendorDown` / network / malformed JSON | vendor 5xx | yes (backoff) | yes (breaker-aware) | after the budget |
| `ConnectorError AuthFailed` | 401/403 | no | no (the connection is broken) | **yes**: mark the connection unhealthy and notify the org |
| `ConnectorError BadInput` / `ZodError` / `ExprRenderError` | our input | no | **no, deterministic** | **yes**: `failed` with the reason |
| "no healthy connection", "unknown action" | config | no | no | yes |
| Prisma P1001/P2024 (DB unavailable/pool timeout) | infra | no | yes (the whole run later) | after the budget |

## Where the budget must live (Q3)
In Postgres, on the Run: `attemptCount int`, incremented in the **same UPDATE** that sets `status='retrying'` (`UPDATE … SET attempt_count = attempt_count + 1 … RETURNING attempt_count`).
It survives re-enqueue, Redis loss and worker crashes. Replay creates a new run and therefore a fresh budget, on purpose. Or use BullMQ's own `attempts` + `backoff` on
the *original* job (throwing from the processor) so BullMQ counts attempts. Either way, one owner of the retry count, not two layers multiplying
([curriculum 14](../../../../opusorganize/apprenticeship/curriculum/14-load-backpressure-timeouts.md): "retries at ONE layer").

## Stop it now (Q4)
`UPDATE "Run" SET status='failed', "finishedAt"=now() WHERE id IN (…)` does **not** stop the loop by itself: the next delayed job still runs `execute`, which overwrites the
status with `running`. You must also remove the delayed jobs: `redis-cli ZRANGE bull:relay-runs:delayed 0 -1`, then find jobs whose `data` has the runId and `ZREM`/`DEL`, or use
`Queue.getDelayed()` + `job.remove()` from a script. The durable fix makes `execute` refuse to run a Run whose status is terminal. That guard is missing on main too.

## Regression test
Unit: a fake queue records `add` calls. `execute` with a runAction that throws a `ZodError` → expect status `failed` and **zero** re-enqueues. With `VendorDown`, expect
re-enqueues to stop after N (a counter kept in a fake DB row, not on the job).

## Postmortem (model)
Impact: 3.1 M junk events, +1.9 s queue wait for all orgs, 3 customer runs looping 12 h · Root cause: retry budget stored on a message that each retry replaces, plus
deterministic errors classified as transient · Actions: budget on the Run row, error taxonomy extended to zod/expr/config, a terminal-status guard in `execute`,
and alerts on "same run started > 20×/h".
