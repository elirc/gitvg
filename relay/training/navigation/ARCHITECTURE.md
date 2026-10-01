# Relay architecture, reconstructed with evidence (at `ae99060`)

## System context
Builders (web, `apps/web`, Next.js) create relays through the API (`apps/api`, Fastify). Triggers arrive as webhooks (`/hooks/t/:bindingId`) or manual runs (`/api/relays/:id/run`).
The API records a **Run in Postgres**, then enqueues `{runId}` on **BullMQ/Redis**. The engine (`apps/engine`, a separate process, ADR-0001) consumes the job, calls vendor APIs through
connectors (`packages/connectors` on `packages/connector-sdk`), and writes checkpoints and events to Postgres. Vendors in dev/test are the fake SaaS farm (`packages/vendor-farm`, ADR-0003).
Secrets are envelope-encrypted per org (`packages/secrets`, `apps/*/src/secrets.ts`, ADR-0004).

## Components
| Component | Responsibility | Evidence |
|---|---|---|
| `apps/api` | auth (dev-login + sessions), connections/OAuth client, relay drafts/publish/run/replay, webhook receiver, run read models | `src/server.ts:37-44`, `routes/*` |
| `apps/engine` | the BullMQ worker; linear + DAG executors; retry policy; idempotency keys; (unwired) fairness, breaker, metrics, triggers, sandbox | `src/worker.ts`, `executor.ts`, `dag-exec.ts`, `idempotency.ts` |
| `packages/shared` | domain vocabulary (RunStatus, RelayDefinition, DAG validation, offload, redaction, metering types) | `src/run.ts`, `relay-def.ts`, `dag.ts` |
| `packages/expr` | the safe template language (no eval), single-pass render, conditions | `src/render.ts`, `condition.ts` |
| `packages/connector-sdk` | `defineConnector`/`defineAction`, the `ctx.http` chokepoint, error taxonomy, certification | `src/connector.ts`, `http.ts`, `errors.ts` |
| `packages/connectors` | MailPost (vendorKey), SheetLite (naturalKey), ChatBox (dedupeWindow), CalendarLite (vendorKey) | `src/*.ts` |
| `packages/db` | Prisma schema + client (Run, StepRun, RunEvent, RelayVersion, Connection, UsageRecord…) | `prisma/schema.prisma` |

## Three flows, file by file
**A. Manual run (the durability path).** `POST /api/relays/:id/run` → `routes/relays.ts:131-147`: find the latest published version → `prisma.run.create({status:"pending", versionId})`
→ `enqueueRun` (`queue.ts:30`, no attempts/backoff) → Redis. Engine `worker.ts:233 execute` → load Run+version+relay → `status:"running"` → `executeVersioned` (`:71`): decrypt tokens
(`secrets.ts`), `seq = count(RunEvent)`, load the `succeeded` StepRuns into `completed` (`:162`) → `executeRun` (`executor.ts`): per step render → `runWithRetry` (in-process retries, sleep)
→ `runAction` (zod parse, derive the key, `action.execute` → `ctx.http` → vendor) → `persistStep` (redact, maybe offload to **memory**, upsert StepRun `succeeded`) → next step. After
the loop: `Run.status = succeeded`. On a throw: `status = failed`, and rethrow to BullMQ (attempts = 1, so it's over).

**B. Inbound webhook.** `POST /hooks/t/:bindingId` → `routes/webhooks.ts`: load the binding + the latest published version → verify HMAC over the re-serialized body with a per-process replay
guard → create the Run pinned to that version → enqueue → 202. The same engine path as A.

**C. Replay.** `POST /api/runs/:runId/replay` → `routes/relays.ts:152-175`: dry-run = `planRun` (render only, linear definitions only), live = a **new Run** with the same trigger and the
chosen version → enqueue. New runId → new vendorKey keys.

## Data model (the durability-relevant part)
- `RelayVersion` (immutable once published; `definition` JSON = linear `{trigger, steps}` or DAG `{nodes, edges}`), `Run` (pinned `versionId`, `status` string, `trigger` JSON).
- `StepRun` = the checkpoint: `@@unique([runId, stepId])`, `output | outputRef`, `idempotencyKey`, `committedAt`. Only `succeeded` rows are ever written.
- `RunEvent` = the append-only log: `@@unique([runId, seq])`. seq from `count(*)` plus fire-and-forget inserts.
- `UsageRecord` (`@@unique([runId, stepId])`) exists, but nothing writes it.

## Dependency boundaries
The apps depend on packages. Packages never depend on apps. Connectors only reach the network through `ctx.http` (documented lint rule). `@relay/shared` and `@relay/expr` are source-only
(`main: ./src/index.ts`), so there's no build ordering for them. The engine and API duplicate `secrets.ts` and `env.ts` (the same KEK default).

## Test strategy
~151 vitest tests, all **in-process with fakes**: executors with injected deps, the vendor farm via `app.inject`, and connectors against the in-process farm (`contract.test.ts`, `certify.test.ts`).
No test touches Postgres, Redis, BullMQ or `worker.ts`. Consequence: the queue-name crash (review #1) and every worker-level durability bug are invisible to CI.

## Build / deploy
pnpm 9 + Turbo (`turbo.json`: build/typecheck/test). Engine built with tsup to `dist/worker.js`. Infra via `packages/db/docker-compose.yml` (Postgres 16 + Redis 7 on default ports).
`.github/workflows/ci.yml` runs lint/typecheck/test with no services, and its comment says "DB/queue wiring is verified via typecheck + build". A runtime
constructor check (review #1) is exactly what typecheck can't see. There's no deploy config in the repo. "Deploy" in the course docs is narrative.
