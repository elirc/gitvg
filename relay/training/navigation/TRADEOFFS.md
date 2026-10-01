# Senior trade-offs: five "Why?" drills

For each decision, fill in the template **before** reading `../_answers/navigation-tradeoffs.md`:
Problem → naive approach → where it fails → options A/B/C → trade-offs → choice → failure modes → how it's tested → how it's monitored → when to revisit.

1. **Run state in Postgres, work in Redis** (ADR-0002, `schema.prisma` header, `queue.ts` comment). Why not keep run state in the BullMQ job data? And why not a Postgres-only
   queue (`SKIP LOCKED`) with no Redis at all?
2. **Checkpoint-per-step with recompute, instead of event-sourced replay** (ADR-0009, `worker.ts:160-171`). Relay stores each step's *output* and skips completed steps. Temporal stores
   *events* and replays workflow *code*. What does each make easy or hard (versioning, non-determinism detection, history size, debugging)?
3. **Idempotency keys that travel to the vendor, declared per connector** (`idempotency.ts`, `connector-sdk` `IdempotencyStrategy`). Versus an engine-side "already sent" table, or
   an outbox with exactly-once delivery. Why is the key derived from `(runId, stepId)`, and when is that wrong?
4. **Retries inside the worker (in-process sleep) vs re-enqueue with delay** (`executor.ts:62-73`). Incidents 002 and 004 are two failed attempts at moving them out. What does a correct design keep from each?
5. **Hand-rolled engine vs adopting Temporal/Restate/Inngest** (ADR-0009 "Alternatives"). With what you now know from the review and the incidents, write the one-page recommendation
   you'd give the CTO today, including the migration cost for in-flight runs.
