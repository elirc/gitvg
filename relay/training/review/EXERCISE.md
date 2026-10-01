# Blind review: Relay's durable execution engine (60 minutes)

You are the new senior on the automation-platform team. Relay says it is "a durable execution engine: runs that
checkpoint, resume, and replay across process death" (`README.md`, ADR-0009, ADR-0016). Before you trust that
claim with customer email, review the repo.

## Scope (read in this order)
1. `apps/engine/src/worker.ts`: the whole file. This is where durability lives or dies.
2. `apps/engine/src/executor.ts`, `idempotency.ts`, `dag-exec.ts`, and `observability/breaker.ts`.
3. `apps/api/src/queue.ts`, `routes/hooks.ts`, `routes/webhooks.ts`, `routes/relays.ts` (publish, run, replay), `routes/runs.ts`.
4. `packages/db/prisma/schema.prisma` (Run, StepRun, RunEvent, UsageRecord).
5. `packages/connector-sdk/src/http.ts` and the four connectors in `packages/connectors/src/`.
6. Skim: `docs/adr/0009-durable-execution.md`, `0016-stuck-run-policy.md`, `docs/postmortems/2026-07-09-vendor-hang-pileup.md`.

Don't open `docs/sprints/flaw-ledger.md`. Those flaws are already harvested, and this review is about what's still wrong.

## Rules
- 60 minutes, timer on. You may run `pnpm test` (151 tests, all green). Ask yourself what a green suite here actually proves.
- For every finding, write: **severity** (P0 to P3) · **file:line** · **what breaks in production, and for whom** · **how you'd prove it** (test, lab
  run or query).
- At least 3 findings must be about a *claim* (a doc, ADR, comment or runbook) that the code doesn't back up.
- Group them: correctness · durability/idempotency · failure handling · security · data growth/perf · operability · tests.

## Prompts, if you're stuck after 30 minutes
- Follow one run from `POST /api/relays/:id/run` to `run.succeeded`. What happens at each `await` if the process dies there?
- Which writes are awaited and which are fire-and-forget? What happens to their errors?
- ADR-0016 describes a timeout, a breaker, a heartbeat, a DLQ and "safe bulk replay". Find the line in `worker.ts` that calls each one.
- Pick each idempotency strategy (`vendorKey`, `naturalKey`, `dedupeWindow`). Who enforces it, and across what scope (attempt, run, or forever)?

Then fill in `COMPARE.md` against `../_answers/review.md`.
