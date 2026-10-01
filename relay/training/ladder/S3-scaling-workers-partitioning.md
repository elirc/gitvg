# S3: 50× scale: workers, partitioning and fairness

**Scenario.** Relay grows from 40 runs/s to 2,000 runs/s peak (an 8-step average, so ~16k vendor calls/s). One enterprise org produces 30% of the traffic in bursts.
Today there's one BullMQ queue (`relay-runs`), `concurrency: 1` per worker, one Postgres, in-process token buckets (`fairness/token-bucket.ts`, unwired),
and the pure fair scheduler `pickOrg`/`pickLane` (`fairness/scheduler.ts`, unwired).

**Constraints**
- Vendor rate limits are **per vendor account** (a connection), shared by every worker (ADR-0013). Exceeding them gets the account banned.
- Interactive test-runs must start in < 2 s even during the enterprise burst.
- Postgres write budget: you may shard, but cross-shard transactions aren't allowed.
- Cost matters: idle workers waiting on slow vendors are money.

**Deliverable: a scaling design (≤ 4 pages)**
1. Capacity math: runs/s × steps × avg vendor latency → the concurrent in-flight calls needed. What that means for Node worker counts, `concurrency`, and DB connections (pooler?).
2. Partitioning: queue per lane? per org-tier? per connector? Show how `pickOrg`/`pickLane` become real. Do you keep BullMQ, and why?
3. Distributed rate limiting: an atomic Redis token bucket (a Lua script), 429 learning (`penalize`), and what happens when Redis is down (fail-closed vs fail-open, per vendor).
4. Data: partition Run/StepRun/RunEvent (by time? by org hash?), what the run-page query looks like, and how the lease (M2) and timers (M4) work per partition.
5. Isolation: one org's poison run (incident 004) or one vendor's hang (the postmortem) must not move another org's p95. Name the bulkheads.
6. The rollout plan and the three dashboards you'd build first.

**Explain before touching**: which current abstractions survive (`ctx.http` chokepoint, keys, checkpoints) and which don't (in-process `TokenBucket`, `MemoryObjectStore`, single queue).

Answer: `../_answers/ladder-S3.md`
