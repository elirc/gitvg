# Blind Code Review — Pulse (60 minutes)

Pulse is a PostHog/Mixpanel-style analytics platform: `apps/ingest` (write-path, Redis Stream producer),
`apps/consumer` (stream → enrich → identity-resolve → Postgres/ClickHouse), `apps/api` (read-path/insights),
`apps/jobs` (cohorts, reconciliation), plus `packages/insights` (query compiler), `packages/stream`,
`packages/auth`, `packages/shared`.

**Do not read `docs/sprints/flaw-ledger.md` or `docs/audits/sprint-13-audit.md` first — they're spoilers (see
`training/README.md`).**

## Task
In 60 minutes, review this codebase as if it were a PR queue you inherited. Focus areas, in priority order for
this pass:
1. **Ingestion throughput** — the write path (`apps/ingest/src/server.ts`, `packages/stream/src/redis.ts`,
   `apps/consumer/src/worker.ts`, `apps/consumer/src/identity.ts`). Where does a single request or a single batch
   do more round-trips than it needs to?
2. **Observability** — `packages/shared/src/pipeline-health.ts`, `docs/ops/dashboards/pipeline.json`,
   `docs/ops/postmortems/2026-07-consumer-stall.md`. If the pipeline degrades, will the right person get paged
   with the right severity?
3. **Aggregation/query performance** — `packages/insights/src/rollup.ts`, `sql-clickhouse.ts`,
   `docs/perf/query-shape-audit.md`. What could silently put load back on the raw path?
4. Anything else you'd flag in a real review (security, data integrity, tests, maintainability) — lower priority
   this pass, but don't ignore something serious if you trip over it.

Write your findings as a list, each with: **file:line**, **severity** (blocker/major/minor/nit), and **why it
matters in production** — one sentence minimum, citing what would actually happen (a metric, a customer symptom,
an incident).

When done, compare against `training/_answers/review.md` and fill in `training/review/COMPARE.md`.
