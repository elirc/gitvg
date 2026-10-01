# S3: reference design (50× scale)

## Capacity math
2,000 runs/s × 8 steps = 16k vendor calls/s. At ~400 ms average vendor latency, that's **~6,400 calls in flight** (Little's law). Node handles thousands of concurrent awaits per process,
so the limit is the DB writes and connections, not CPU: each step = 1 checkpoint upsert + ~2 events + lease renewals, so roughly 50k writes/s. That's beyond one Postgres primary with
today's write pattern. Hence: (1) cut the writes (events = transitions only, batch event inserts per step, heartbeat every 10 s rather than per call), (2) PgBouncer in transaction
mode (Prisma `pgbouncer=true`), and (3) shard by org.

Workers: `concurrency` 200 to 500 per process (I/O bound), ~20 to 30 processes, autoscaled on **in-flight calls and oldest-job age**, not CPU.

## Partitioning and fairness
- Lanes: `runs:interactive`, `runs:scheduled`, `runs:bulk` (separate BullMQ queues). Interactive has its own reserved workers (a bulkhead), so test-runs start < 2 s whatever the burst.
- Org fairness: no queue per org (100k orgs is too many). A dispatcher per lane pulls from per-org Redis lists using `pickOrg` (inFlight/weight, capped per org), and pushes to the
  worker queue only when the org is under its cap. `pickLane`'s starvation limit keeps bulk alive.
- Keep BullMQ: it's retries, delays, stall detection and visibility for free. Its locks aren't the truth (M2 leases are). Revisit (Temporal, or SQS+Postgres) if the dispatcher grows into a scheduler.

## Distributed rate limits
A token bucket per **vendor account** (connection → external account id) in Redis: a Lua `take(n)` that is atomic (refill by elapsed time + decrement), and `penalize(retryAfter)` from 429s.
Redis down → **fail-closed** for vendors with account-ban risk (hold the calls, park runs), fail-open for our own internal steps. Calls that can't get a token are parked (Timer), not slept.

## Data
Shard Run/StepRun/RunEvent by `orgId` hash (Citus, or app-level: 8 logical shards on 2 to 4 physical DBs). Every run-scoped query already has `runId`, so route by `run.orgId` (encode the shard in
the run id prefix to avoid lookups). RunEvent is partitioned monthly inside each shard (S2). Timers and leases are per shard, with the poller per shard (`SKIP LOCKED`).

## Isolation (bulkheads)
Per-org concurrency caps (poison or burst in one org can't take > X% of workers) · per-connector breakers shared via Redis (a hung vendor degrades only its own runs) · per-lane worker pools
· per-org retry budgets on the Run row (incident 004) · an event budget per run (incident 005).

## Rollout and dashboards
Shadow the dispatcher (compute the decisions, don't act) → interactive lane first → bulk → sharding last (the most irreversible). Dashboards: (1) oldest job age per lane and per top org,
(2) vendor calls in flight + 429 rate per vendor account + breaker states, (3) DB write rate by table + p95 checkpoint write + lease expiries/min.

## Rubric
Little's-law math with a stated latency · identifies DB writes (not CPU) as the bottleneck · lanes + org fairness with a concrete mechanism · atomic, account-scoped rate limits with a
failure mode chosen per vendor · shard key justified by the query patterns · explicit bulkheads that map back to incidents 002/004/005 · a staged rollout.
