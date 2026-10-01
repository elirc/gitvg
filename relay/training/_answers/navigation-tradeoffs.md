# Trade-off drills: reference answers

## 1. Truth in Postgres, work in Redis
Problem: runs are business records that must survive infra loss, but workers need a fast, blocking work feed. Naive: put the whole run state in the job (`job.data`, `job.updateData`).
Fails: Redis eviction/flush/failover loses customer history, you can't query "all runs for org X", and there's no joins or retention control. Options: A) state in the job; B) Postgres truth +
Redis queue (chosen); C) Postgres-only queue (`FOR UPDATE SKIP LOCKED` / pg-boss / graphile-worker). Trade-offs: B = two stores and a dual-write gap (Run row committed, enqueue
failed → needs a sweeper, which doesn't exist: review #4). C = one store, a transactional enqueue (no gap), and fewer moving parts, but polling load and connection-heavy workers at high
throughput. Choice here: B, for the BullMQ features (delays, stalls, rate limits). **Failure modes:** a lost enqueue (pending forever), a Redis-only fact (incident 002).
Tested: today, nothing. It should be "kill Redis mid-run" in the lab. Monitored: `pending` runs older than 1 min, oldest job age. Revisit: if the sweeper plus
timers plus leases are all in Postgres anyway (M2, M4), C removes a whole class of gaps at Relay's current scale. It's a serious option.

## 2. Checkpoints vs event-sourced replay
Relay: record outputs, skip done steps, recompute the frontier. Easy: small mental model, cheap resume, no replay-determinism rules for *code* (only for identity and inputs), readable
StepRun table. Hard: no record of *decisions* (which branch a filter took is recomputed, and a condition change between versions flips it), no detection of non-determinism (M1
adds a guard), and a fan-out's per-item checkpoints explode rows. Temporal: easy versioning *detection* (the replay fails loudly), a complete audit, timers/signals as first-class events. Hard:
determinism constraints on all workflow code, history size limits (continue-as-new), and a learning curve. Choice for the course: checkpoints (you can see the whole mechanism).
Revisit when long waits, signals and compensation arrive (S1): that's the point where you'd be re-implementing Temporal's event history by hand.

## 3. Keys that travel to the vendor
Only the system that performed the effect knows whether it happened. An engine-side "sent" table can't close the crash window (the vendor ack and our write are two commits). So:
vendorKey (strong, the vendor enforces it), naturalKey (a content identity: dangerous scope, review #9), dedupeWindow (weak, and not even enforced: review #8). `(runId, stepId)` is right for
"this step of this run". It's wrong when a *new* run is the same logical intent (replay of a failed run, M3; a duplicate trigger) and wrong when step ids change meaning (incident 001).
Monitored by: vendor-side duplicate reports (the farm could expose a counter), and "same key, different input" (hash on StepRun).

## 4. In-process retry vs re-enqueue
In-process: simple, keeps state in memory, and the attempt counter is naturally bounded. But it pins a worker during the back-off, and a crash loses the attempt count (harmless, because resume restarts the
step). Re-enqueue: frees the worker, but now the **timer and the budget must be durable** (incident 002 lost the timer in a deduped job id, incident 004 lost the budget with each new
message). The correct design: short waits (< ~5 s) in-process; long waits → a Postgres Timer (M4) + a budget on the Run row + a lease (M2). One retry owner per layer.

## 5. Hand-rolled vs Temporal (a sample recommendation)
Keep the hand-rolled engine for linear/DAG step execution for one more quarter, **but** stop building workflow primitives on it. Priority fixes: J1, the M2 lease, M4 timers, M1 guards.
Start a Temporal (or Restate) spike for S1-class workflows (signals, month-long waits, sagas). Migration: new runs on the new engine per relay (a flag on RelayVersion), in-flight runs finish
on the old one (pin), and replay/history stay readable in Postgres. Cost: about 1 to 2 engineer-quarters plus the ops for a Temporal cluster (or the cloud price), against re-implementing
event history, timers, signals, versioning and visibility ourselves, which are exactly the features incidents 001 to 005 show we get wrong.
