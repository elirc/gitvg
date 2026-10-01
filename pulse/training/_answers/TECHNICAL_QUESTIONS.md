# TECHNICAL_QUESTIONS answer key (sealed) — terse, evidence-pointer style

1. 202 promises "durably queued," not "processed/queryable." The file's own comment: "The SDK must assume nothing
   about queryability from this response" (`server.ts:184-186`). Enrichment, identity resolution, and storage all
   happen later in the consumer — a client polling immediately after 202 may not see the event yet.
2. The unique index on `uuid` (mentioned in `store.ts`'s header comment, physically defined in the Prisma schema,
   not shown in this file) makes `skipDuplicates: true` a no-op INSERT for a uuid already present.
   `result.count` = rows actually inserted; `events.length − result.count` = redeliveries this round.
3. `batchEnrich` (enrichment) memoizes per distinct UA/IP across the whole batch — O(distinct values), not
   O(events). The identity-resolve loop `await`s `resolver.resolve()` per event sequentially — O(events) awaited
   DB round-trips on a cache miss. Under a burst of N new anonymous ids, that's N sequential round-trips before
   the batch can insert. See review finding #2.
4. `PipelineSample` documents FOUR signals (ingest rate, consumer lag, DLQ depth, insert p95) but `assessPipeline`
   only assesses THREE against thresholds (lag, DLQ, insert p95) — `ingestRatePerSec` is carried in the sample and
   shown on the dashboard (panel 1) but never gates the status. Worth noting as its own minor finding if a learner
   catches it. Overall status: the worst signal wins, via the `escalate()` closure's rank comparison
   (`pipeline-health.ts:51-54`).
5. No lock on cache-hit/existing-mapping paths because they're read-only against already-consistent state — no
   race to protect against. Without the re-check inside the lock, two concurrent first-sights of the same
   `distinctId` could both pass the outer `findPersonId` miss, both acquire the lock in sequence, and the SECOND
   one (if it didn't re-check) would call `createPersonWithMapping` again — producing two Person rows for one
   real user (a duplicate-person bug, breaking every downstream unique-count and merge).
6. The capability boundary is the write/secret key split (mentioned in `server.ts:75` comment) — a write key can
   only ingest events for its project, nothing sensitive; CORS being open just lets any customer website POST
   events with its own project's write key. The dashboard API serves account data, so same-origin is required
   there. Enforced by `originAllowed()` (`packages/auth/src/origin.ts`, called at `server.ts:123`) plus the key
   type/capability check (`packages/auth/src/capability.ts`).
7. The in-memory model (`InMemoryEventStore`-style stream implementation covered by `packages/stream`'s own
   tests) gets tested; `RedisEventStream` itself does not run against a real Redis in CI. A bug in the actual
   Redis command usage (e.g., wrong XREADGROUP arg order, or — as review finding #1 shows — a missing pipeline
   for batched XADD) can ship with 100% coverage on the port's contract while never being exercised against real
   Redis semantics.
8. `computeBehavioralMembers` is pure over the same `events` + `now()`; `added`/`removed` diffs are computed
   against `store.currentMembers()` BEFORE `replaceMembers` runs, so a repeat call with identical membership
   produces an empty diff regardless of `now()`. What `now()` changes is only the STORED `computedAt` timestamp —
   calling twice with different `now()` values updates `membersComputedAt` each time (arguably a staleness-
   tracking quirk, not a membership-idempotency break) but never changes `added`/`removed` or the member set
   itself for identical input events.
9. `compileTrendRollup` (`rollup.ts:24-39`) never references `spec.breakdown` at all — it only selects
   `bucket, value` grouped by day. If eligibility wrongly allowed a breakdown spec through, the customer would get
   a chart silently missing its breakdown dimension (e.g., asked for "pageviews by browser," got a single
   undifferentiated line) with NO error and no `x-cardinality-notice`-style indication anything was dropped —
   silent wrong data, strictly worse than INC-002's "just slower" failure mode.
10. Rollups only precompute the SPECIFIC shapes you name (`query-shape-audit.md`'s explicit rule). Building them
    on Postgres first would have fixed maybe ~70% of query load (the hot/stable shapes) but done nothing for
    criterion #1 (ingest pressure — btree/index maintenance stalling OLTP) or the ad-hoc/breakdown/funnel ~30% of
    load, which the audit explicitly says rollups can't help ("a rollup can only precompute the questions you
    named"). The `load-report-pg-breaks.md` "honest alternative" section confirms this was actually tried
    (partitioned-Postgres + rollups spike branch) and it helped ingest but did NOT fix criterion #2 for
    arbitrary-filter queries — evidence, not assumption, is why migration came first and rollups came after
    (S07 then S12).
