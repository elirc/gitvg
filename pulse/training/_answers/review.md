# Review answer key — Pulse (sealed)

Ranked by production severity. Evidence is a real path in this repo as of commit `0b6d520` (main, 2026-09-23).
Findings 1–9 are the assigned bias (ingestion throughput / observability / aggregation performance); 10–17 are
broader review findings for completeness.

## Blockers / Majors

1. **[MAJOR][perf] Ingest batch POSTs XADD sequentially, one Redis round-trip per event, on the hot path.**
   `apps/ingest/src/server.ts:163-181` — `for (const input of inputs) { ...; await stream.add(queued); }`, and
   `packages/stream/src/redis.ts:34-37` `add()` issues exactly one `XADD`. The SDK batches up to `MAX_BATCH = 100`
   events per POST (`server.ts:21`). A 100-event batch therefore does 100 sequential awaited XADDs before the
   handler can return 202 — not one pipelined multi-command call. The header comment states the target is
   "p95 < 15ms" for the hot path; that target is for a *single* event, and batch requests silently pay N× the
   round-trip latency with no pipelining. Under a real burst (e.g. a SPA that batches 50-100 events on route
   change) this is the dominant ingest-latency cost, not the validation or auth that the file's comments dwell on.
   Fix direction: `RedisLike` already models a minimal structural interface — add a `xaddPipeline` batch method (or
   use `redis.multi()/pipeline()`) and change `add` to accept an array.

2. **[MAJOR][perf] The consumer resolves identity sequentially per event inside a supposedly-batched pipeline.**
   `apps/consumer/src/worker.ts:63-77` — enrichment is explicitly vectorized over the batch (comment: "batch
   enrichment... vectorize over the batch instead of grinding it one row at a time", the S07 harvest of ledger
   flaw #2). But the very next stage in the same function does exactly what enrichment was fixed to stop doing:
   `for (const raw of enrichedBatch) { ...; await deps.resolver.resolve(...); ... }` — one `await` per event, each
   potentially a cache miss hitting `PersonStore.findPersonId` (a DB round-trip; see `identity.ts:73`). A batch of
   200 new anonymous ids (e.g. a traffic spike from a newly-launched project, or a bot crawl with random
   `distinctId`s) means 200 sequential DB round-trips before that batch's insert, directly inflating
   `pulse_insert_batch_ms` (the metric `docs/ops/dashboards/pipeline.json` panel 4 tracks) and, transitively,
   `pulse_stream_backlog`. This is the same shape of bug the ledger already harvested once for enrichment — it
   was not applied to the resolve stage.

3. **[MAJOR][observability] `assessPipeline`'s in-memory Map caches are unbounded — no size cap, only lazy
   TTL-at-read eviction.** `apps/consumer/src/identity.ts:44` (`private readonly cache = new Map<...>()`) and
   `packages/auth/src/resolver.ts:53` (same pattern). Both caches only remove an entry when that exact key is
   looked up again and found expired (`resolve()`'s `hit.expiresAt > this.now()` check) — a key that stops being
   queried (an anonymous visitor who never returns, a revoked write key nobody re-presents) stays in the Map
   forever. At scale (millions of distinct anonymous ids over a consumer process's lifetime) this is slow,
   unbounded memory growth with no metric exposing cache size — nothing on `docs/ops/dashboards/pipeline.json`
   would show a consumer OOMing from cache growth until it happens. Needs either a bounded LRU or a periodic sweep,
   plus a gauge.

## Majors continued

4. **[MAJOR][perf] `BufferedColumnStore` only flushes on size, never on time, despite its own doc comment saying
   otherwise.** `apps/consumer/src/columnstore.ts:8` states "Inserts are async... we flush on size or time", but
   `insert()` (line 112-115) only checks `this.buffer.length >= this.maxRows` — there is no timer, no
   `setInterval`, no time-based flush anywhere in `apps/consumer/src` (confirmed: `flush()` is only called from
   `insert()`'s size check and directly from tests). Under real but moderate traffic — anything sustained below
   `maxRows` (10,000) events between deploys/restarts — rows sit in the in-memory buffer indefinitely. They are
   invisible to ClickHouse (and therefore to every dashboard, funnel, and the loss-reconciliation job's
   `storedCount`) until either the buffer fills or the process exits/restarts (at which point, per `shutdown.ts`,
   check whether shutdown flushes — if it does, a graceful deploy silently hides this; if a process is OOM-killed
   or crashes, that buffer's contents are lost even though ingest already returned 202 for them). This directly
   contradicts the "at-least-once + idempotent apply = effective exactly-once" guarantee the rest of the codebase
   is proud of (see `store.ts` header comment) — the guarantee only holds once a flush actually happens.
   **Presented as working (a doc comment) but isn't (the code) — the classic AI-generated-code smell the brief
   asks to flag.**

5. **[MAJOR][observability] Pipeline severity escalation has no test asserting monotonic escalate() safety across
   refactors — `pipeline-health.ts`'s if/else-if ladders are hand-ordered (crit checked before warn) with nothing
   structurally preventing someone from reordering them and silently downgrading the worst-case status.** See
   `training/incidents/001-pipeline-health-severity-inversion.md` for exactly this failure mode planted as a
   drill. Even independent of that planted incident: `assessPipeline` has three separate if/else-if ladders
   (lag, DLQ, insert-p95) that all follow the same "check the stricter bound first" convention by hand, with no
   assertion (e.g. a generic `escalateFromThresholds` helper, or a property-based test "assessed status is
   monotonic in each input") enforcing it. That's a design smell independent of whether it's currently correct.

## Minors

6. **[MINOR][perf] `overWatermark()` in `apps/ingest/src/server.ts:88-97` samples stream depth at most once a
   second (good — avoids an XLEN per request), but the sampled value is a single shared closure variable with no
   per-instance jitter.** If ingest runs as N replicas behind a load balancer, every replica independently samples
   `XLEN` on its own 1s cadence — fine at small N, but at high replica counts this becomes N XLEN calls/sec against
   the same Redis stream, and there's no metric exposing how often `overWatermark` trips 429 vs. how close it is
   to the watermark (only a boolean 429/not-429 at the edge — no `x-backlog-depth`-style header or counter).
   Low severity now (Redis XLEN is cheap), but worth a comment/metric before replica count grows.

7. **[MINOR][observability] `pulse_loss_ratio` (panel 5, `docs/ops/dashboards/pipeline.json`) and the hourly
   `runLossReconciliation` (`apps/jobs/src/reconcile-loss.ts`) compare `acceptedCount` vs `storedCount` in
   ClickHouse — but per finding #4, rows can sit in `BufferedColumnStore`'s in-memory buffer, accepted-but-not-yet-
   stored, for an unbounded time under moderate traffic. The reconciliation job has no way to distinguish
   "genuinely lost" from "sitting in an unflushed buffer" — a legitimate flush-delay will register as loss ratio
   until the next flush, meaning the alarm threshold (`docs/ops/dashboards/pipeline.json` warn 0.01%) can false-
   fire or, worse, mask a real loss underneath expected flush lag. This is finding #4's blast radius on the
   pipeline's own "conscience" metric — worth reading together with it.

8. **[MINOR][perf] `RedisEventStream` (`packages/stream/src/redis.ts`) is explicitly "typechecked and reviewed but
   not run in CI (CI is Redis-less)"** (file header). That is a stated, deliberate trade-off, not a defect by
   itself — but it means findings #1 and #2 (both inside/adjacent to this file's call sites) have zero automated
   regression coverage against a real Redis. A load test (`load/k6-ingest.js`) exists but nothing in this repo
   wires it to catch a throughput regression in CI; it's a manual/lab artifact per `docs/perf/*`.

9. **[MINOR][observability] The S15 postmortem's own action items (SDK queue-depth beacon, client-side drop-rate
   alert) are filed but not implemented in this snapshot** — `grep`ing for a queue-depth event or beacon in
   `packages/sdk` turns up nothing matching `docs/ops/postmortems/2026-07-consumer-stall.md`'s action item #1.
   Not a code bug — a genuine open gap the postmortem itself documents. Good example of "read the ops docs, then
   verify the code actually did what the doc says," not "trust the doc."

## Broader findings (lower priority this pass)

10. **[MINOR][correctness] `packages/insights/src/rollup.ts`'s `isRollupEligible` has no negative test for
    `spec.days` bounds against the rollup table's actual retention** — `compileTrendRollup` builds
    `day >= today() - {p3:UInt16}` with `spec.days` up to 365 (schema max, `spec.ts:40`), but nothing in
    `rollup.ts` or its tests asserts the `events_daily` materialized view actually retains 365 days. If it doesn't,
    a long-window trend silently returns a truncated/short series from the rollup with no indication it's
    incomplete (compare with the honest under-sampling design in `sampling.ts`, which explicitly flags
    `reliable: false` — this path has no equivalent).
11. **[MINOR][maintainability] `apps/consumer/src/worker.ts`'s `processBatch` does five sequential logical stages
    (validate → enrich → sessionize → identity-resolve → insert) in one ~60-line function with no per-stage
    timing.** Combined with #2, when `pulse_insert_batch_ms` spikes there's no sub-metric to tell you whether the
    time went into enrichment, identity resolution, sessionization, or the actual DB insert — you'd have to add
    instrumentation mid-incident.
12. **[NIT] `apps/ingest/src/server.ts:166`** hashes PII per-event with `createHash("sha256")` — correct, but a new
    `Hash` object per event per prop is allocated on the hot path rather than reusing a hash instance; likely
    immaterial next to the Redis round-trip cost in #1, but worth noting only after #1 is fixed (don't
    micro-optimize a stage that isn't the bottleneck).
13. **[NIT] `docs/ops/dashboards/pipeline.json` panel thresholds (`lagWarn: 50_000`) are duplicated by hand** in
    `packages/shared/src/pipeline-health.ts`'s `DEFAULT_PIPELINE_THRESHOLDS` — currently in sync, but nothing
    guarantees they stay in sync; a threshold change in code needs a matching manual dashboard-JSON edit.
14. **[NIT] `CachedKeyResolver.maybeTouch`** (`packages/auth/src/resolver.ts:92-96`) is correctly fire-and-forget
    and swallows errors — good hot-path hygiene — but swallows them with an empty `.catch(() => {})`, so a
    persistently-failing `touchLastUsed` (e.g. a bad migration) is invisible; no counter increments on that catch.
15. **[NIT] `docs/perf/load-report-pg-breaks.md` and `query-shape-audit.md`** are excellent, evidence-driven perf
    docs (worth reading as *examples* of how to write one) — flagging only because their existence makes findings
    #1/#2/#4 more surprising: the team clearly knows how to measure ingest/aggregation performance rigorously
    (the PG→ClickHouse migration report) but that rigor wasn't applied to the Redis batching or buffer-flush paths.
16. **[NIT] `apps/api/src/server.ts:297-303`** (`GET /events/:projectId` list-events-ish endpoint, if present) —
    worth a quick check for `take`/pagination discipline generally; not deep-read this pass, flagged for a future
    pass focused on the read API rather than ingestion.
17. **[NIT] No k6 threshold/pass-fail gate in `load/k6-ingest.js`** as committed — worth checking whether the load
    test asserts a p95/error-rate threshold (fails the run) or only produces numbers a human reads; if the latter,
    a regression like #1/#2 could run through it without failing anything.

## Old-AI-generated smells specifically flagged
- **#4** (doc comment claims "flush on size or time"; code only does size) — textbook "docs claiming things the
  code doesn't do."
- **#3** (unbounded caches with no eviction beyond lazy TTL) — a common LLM-generated-code smell: TTL is treated as
  equivalent to bounded memory, which it isn't for a Map that's never swept.
- **#9** — postmortem action items filed as "done" in narrative tone but not actually implemented in code; verify
  claims against the diff, not the prose.
