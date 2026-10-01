# Sprint 12 — Reporting & Analytics

**Branch:** `sprint-12/reporting` · **Size:** L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** Graduate from ORM-only queries: raw SQL with window functions and CTEs, a Redis cache-aside layer with event-driven invalidation, a small chart kit, and memory-safe streamed CSV exports.

---

## Phase A — Setup

Issues:
1. `Headcount report: by country/type/time with MoM trend`
2. `Workforce cost report: payroll + expenses + invoices in base currency`
3. `Time-off utilization + onboarding funnel reports`
4. `Redis cache-aside with event-driven invalidation`
5. `Chart kit in packages/ui; report pages`
6. `Streamed CSV exports (+ async email-link for large ones)`

## Phase B — Commit sequence

| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(api): org timezone setting + date-range filter helper` | all report bucketing respects org TZ; 🔗 S6 date conventions doc extended |
| 2 | `feat(api): headcount report — raw SQL with month buckets and window functions` | `$queryRaw`; LAG() for MoM delta; every clause annotated |
| 3 | `feat(api): workforce cost report — CTEs joining payroll, expenses, invoices` | converted via dated ExchangeRate rows (as-of-month rate) |
| 4 | `feat(api): time-off utilization + onboarding funnel (time-in-stage)` | funnel uses status-transition audit rows — the S4 single-write-path decision pays off *again*; FILTER clauses |
| 5 | `test(api): golden reconciliation tests — reports vs source-of-truth fixtures` | every report number re-derivable by hand from the fixture |
| 6 | `feat(api): redis cache-aside for report endpoints — TTL + stampede lock` | cached wrapper: key = (org, report, params-hash) |
| 7 | `feat(api): event-driven invalidation — payroll.completed busts cost report, etc.` | S11 registry consumers; invalidation map is one readable table |
| 8 | `refactor(api): dashboard aggregates (S5) go through the cache layer` | **harvests the S5 flaw** — commit body quotes the ledger |
| 9 | `feat(ui): chart kit in packages/ui — trend line, stacked bar, funnel (recharts wrap)` | per dataviz conventions: palette, axes, tooltips consistent |
| 10 | `feat(web): reports section — four report pages with range/country filters` | filters URL-synced (S3 pattern) |
| 11 | `feat(api): streamed CSV export for every report` | Node stream pipeline: cursor query → transform → response; constant memory |
| 12 | `feat(api): large exports as BullMQ job + email download link` | threshold documented; link is a signed URL (S8 pattern) |
| 13 | `test(api): 100k-row export under constant memory (heap sampling in test)` | |
| 14 | `test(api): cache behavior — hit, miss, TTL, event invalidation, stampede lock` | |
| 15 | `test(e2e): run payroll → cost report reflects it after invalidation` | |
| 16 | `docs: query-plan walkthrough — EXPLAIN ANALYZE on the two heaviest reports` | `docs/curriculum/sprint-12-explain.md`, screenshots + prose |
| 17 | `docs: ADR-0012 cache-aside with event invalidation; curriculum note` | |

## Phase C — Draft PR

"How to review": read the SQL commits (2–4) with the EXPLAIN walkthrough doc open beside them → reconciliation tests (5) → cache layer (6–8) → streaming (11) → UI.
PR body states the performance contract: cached report p95 < 50ms; cold < 800ms on the 1k-worker seed.

## Phase D — Teaching comments (~17)

Key placements:
- `$queryRaw` boundary — 📘 when the ORM stops paying: aggregation is SQL's home turf; parameterization still non-negotiable (injection)
- window function — 📘 LAG() over months vs self-join; read the EXPLAIN doc for the plan difference
- CTE structure — 🔍 review-lens: name your CTEs like functions; each should be runnable alone
- FILTER clause — 📘 one pass, many conditional aggregates, vs N subqueries
- as-of-month FX — 🔗 the dated ExchangeRate table (S7) exists precisely for this question: "what was the rate *then*?"
- funnel from audit rows — 🔗 S4's single write path made history queryable; you can't compute time-in-stage from a status column
- cache key hashing — ⚠️ params must be canonicalized before hashing (key order!) or your hit rate silently dies
- stampede lock — 📘 dogpile effect: one recompute, everyone else waits briefly or gets stale; the trade
- TTL + invalidation both — 📘 invalidation for the events you know; TTL as the backstop for the ones you forgot
- stream pipeline — ⚠️ `res.write` backpressure; why `pipeline()` not manual `.on('data')`; the heap-sampling test proves it
- commit 8 — 🎯 flaw harvest: quotes the S5 ledger entry, shows before/after dashboard latency

## Phase E — Planted debate

**Thread: "Report queries on the live DB vs a read replica vs a warehouse?"**
- Live DB: fine at our scale, risks heavy queries stealing OLTP capacity.
- Replica: isolation, replication-lag caveats.
- Warehouse: right at real scale, wildly premature here.
- **Resolution:** live DB + statement timeouts + the cache layer, with written triggers for each escalation step. Lesson: *know the next two rungs of the ladder before you need them.*

## Phase F/G — Finalize

- Squash: `feat(sprint-12): reporting, caching, streamed exports (closes #…)`
- Deferred issues: scheduled report emails; custom report builder; replica escalation (tracking issue with the trigger conditions).
- Flaw ledger: **S5 uncached-dashboard flaw harvested (commit 8) — mark closed.** The S3 missing-index flaw remains — S13 finds it "in the wild."

**Recap "one big idea":** aggregate in the database, cache with both invalidation *and* TTL, and stream anything unbounded.
