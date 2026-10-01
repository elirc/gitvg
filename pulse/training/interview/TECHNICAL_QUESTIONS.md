# TECHNICAL_QUESTIONS.md — Pulse (10 questions, all specific to this codebase)

Answer in writing before checking any source. Then verify against the file/line cited.

1. **API design / contracts.** `POST /e` (`apps/ingest/src/server.ts:114-186`) returns `202 Accepted`, not `200
   OK`. What does the 202 promise the caller, and what does it deliberately NOT promise? What's the one comment in
   that file that states this explicitly, and why does it matter for what the SDK is allowed to assume right
   after the call returns?

2. **DB / batching.** `apps/consumer/src/store.ts`'s `PrismaEventStore.insertBatch` uses `createMany` with
   `skipDuplicates: true`. Explain exactly how `(batch length − result.count)` becomes a duplicate-count metric,
   and why that arithmetic only works because of a specific DB-level constraint — name it and where it must live
   (hint: it's not in this file).

3. **Performance (this repo's real, unplanted bug).** Trace `apps/consumer/src/worker.ts`'s `processBatch` and
   compare how it treats enrichment (`batchEnrich`, line 61) versus identity resolution (the `for` loop at lines
   64-77). Both process the same batch. One is vectorized across the batch; the other is not. Which, and what's
   the concrete cost difference under a burst of new anonymous `distinctId`s?

4. **Observability.** `packages/shared/src/pipeline-health.ts`'s `assessPipeline` combines four independent
   signals (lag, DLQ, insert p95, plus — read the file — is there a fourth actually checked, or only three coded
   against four documented?) into one status. What rule decides the OVERALL status when signals disagree, and
   where exactly is that rule implemented (name the function)?

5. **Concurrency.** `apps/consumer/src/identity.ts`'s `resolve()` uses "double-checked locking": a lock is only
   acquired on a likely-create path, with a re-check inside. Explain why the common path (cache hit or existing
   mapping) takes NO lock, and what would go wrong (be specific: not "a race," but what the race produces) if the
   re-check inside the lock were removed.

6. **Security.** `apps/ingest/src/server.ts` registers CORS with `origin: true` (any origin allowed) while
   `apps/api` (per the same file's comment) uses same-origin only. Explain why an *analytics ingest* endpoint can
   safely allow any origin when a *dashboard* API cannot — what's the actual capability boundary that makes this
   safe, and where is it enforced (name the file)?

7. **Testing strategy.** `packages/stream/src/redis.ts`'s file header states it is "typechecked and reviewed but
   not run in CI (CI is Redis-less)." What DOES get tested instead (name the other file/class), and what category
   of bug (give a concrete example from this codebase, not a generic one) could ship despite 100% coverage on that
   substitute?

8. **Async jobs / idempotency.** `apps/jobs/src/recompute.ts`'s `recomputeCohort` claims to be idempotent: "the
   same events + same current membership yield an empty diff and identical stored state." Walk through the
   function and show exactly which lines make that true — what would break the claim if `replaceMembers` were
   called twice with different `now()` values for the same actual membership?

9. **Query correctness vs. performance.** `packages/insights/src/rollup.ts`'s `isRollupEligible` and
   `compileTrendRollup` exist as an optimization over `compileTrendClickhouse`. If `isRollupEligible` were buggy
   in the OPPOSITE direction from INC-002 (too permissive instead of too strict — e.g., allowing a spec with
   `breakdown` set to route to the rollup), what would the customer actually see, and why would it be worse than
   INC-002's failure mode? Use `compileTrendRollup`'s actual SQL (does it reference `spec.breakdown` at all?) to
   justify your answer.

10. **Data model / migration.** `docs/perf/load-report-pg-breaks.md` and `docs/perf/query-shape-audit.md` together
    justify two different decisions: migrating storage engines (PG → ClickHouse) and building rollups on top of
    the new engine. Explain why these are two SEPARATE decisions with two separate pieces of evidence, rather than
    one — what would have gone wrong if the team had built rollups on Postgres instead of migrating first, per the
    "honest alternative" paragraph in `load-report-pg-breaks.md`?
