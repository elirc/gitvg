# INC-002 — `/insights/trend` p95 doubled after a "readability" refactor, ClickHouse CPU up

**Branch:** `training/incidents/002-rollup-eligibility-array-identity` (commit `8188f38`)
**Severity as reported:** SEV-3 (customer-visible slowness, no data loss/incorrectness)
**Status:** Open — assigned to you

## Alert / symptom as on-call saw it

```
[Grafana] pulse-api / insights.trend.p95 — WARN
  p95 (5m): 1,180ms   (was ~410ms same time yesterday)
  fired: 2026-09-21 14:32 UTC

[Grafana] clickhouse / cluster_cpu_pct — WARN
  cpu: 71%   (baseline ~35% at this traffic level)
```

## What support/analytics saw
Several customers on the growth dashboard filed "the trends page feels sluggish today" — no errors, just slow.
Nothing in the API's error logs; every `/insights/trend` request still returns 200 with correct data, just slower.

## Query-shape context (for background, already in the repo — not new)
`docs/perf/query-shape-audit.md` measured (30-day window, before this regression): **~70% of all `/insights/trend`
load is the two shapes routed to the daily rollup** (plain daily count, plain daily unique-by-event) — the audit's
whole point was that those two shapes are hot, stable, and cheap to precompute, at 380ms and 1.4s raw-path p95
respectively vs. whatever the rollup path costs (much less — a handful of rows in `events_daily` vs. scanning
`events`). The routing decision is made per-request in `apps/api/src/index.ts:73-76`:
```ts
const { text, params } = isRollupEligible(spec)
  ? compileTrendRollup(spec, projectId)
  : compileTrendClickhouse(spec, projectId);
```
and surfaced to clients via the `x-served-by` response header (`rollup` or `raw`) — `apps/api/src/server.ts:344,
350, 355`.

## Response header sample, captured during the incident (10 consecutive plain daily-count requests, same project)
```
x-served-by: raw
x-served-by: raw
x-served-by: raw
x-served-by: raw
x-served-by: raw
x-served-by: raw
x-served-by: raw
x-served-by: raw
x-served-by: raw
x-served-by: raw
```
Every one of these was a plain daily `count(*)` for a single named event, no filters, no breakdown — the exact
shape the query-shape audit calls the #1 rollup candidate (41% of total load). Yesterday's captures (not shown,
described by the on-call handoff notes) were "roughly half rollup, half raw, matching the audit's mix."

## Suspect change (merged the day before the alert)

```diff
+// Named for readability at the call site below — "no filters applied" reads clearer than a bare `.length === 0`.
+const NO_FILTERS: TrendSpec["filters"] = [];
+
 export function isRollupEligible(spec: TrendSpec): boolean {
   return (
     spec.interval === "day" &&
-    spec.filters.length === 0 &&
+    spec.filters === NO_FILTERS &&
     spec.breakdown === undefined &&
     spec.event !== undefined // rollup is keyed by event name
   );
 }
```
— `packages/insights/src/rollup.ts`, commit `8188f38`, "refactor(insights): name the empty-filters check for
readability". Pitched as a pure readability cleanup with no behavior change; small enough that it merged same-day
without a perf regression test run against it (this package's Vitest suite — `rollup.test.ts` — covers this exact
function, but the diff shipped without confirming it green).

## Your task
1. **Diagnose**: why does a query with zero filters (`spec.filters` is `[]`, an empty array, produced by
   `TrendSpecSchema`'s `.default([])`, per `packages/insights/src/spec.ts:36`) no longer satisfy
   `spec.filters === NO_FILTERS`? Explain the JS/TS semantics precisely — don't just say "it's a typo."
2. **Reproduce**: `rollup.test.ts`'s first test case already exercises this. Run it (or trace it by hand) against
   the buggy code and state what it returns and why.
3. **Fix**: restore correct eligibility, and explain why an array/object identity comparison (`===`) is never the
   right tool for "is this collection empty/equal," in JS or TS.
4. **Blast radius check**: is this a correctness bug or a pure performance regression? Justify using
   `compileTrendClickhouse` vs `compileTrendRollup`'s actual output for the same spec.
5. **Regression test**: the fix must fail on the buggy code and pass on your fix, and should assert on the
   OBSERVABLE contract (`isRollupEligible` returning `true`), not just that the constant is gone.

No hints beyond this file. Answer key: `training/_answers/002-rollup-eligibility-array-identity.md`.
