# INC-002 answer key (sealed)

## Root cause
`NO_FILTERS` is a module-level array literal, `const NO_FILTERS: TrendSpec["filters"] = []`, created **once** when
the module loads. `spec.filters` for a real request is a **different array instance** — freshly created every time
`TrendSpecSchema.parse()` applies its `.default([])` (`packages/insights/src/spec.ts:36`) or every time a caller
builds a `TrendSpec` object literal with `filters: []`. In JavaScript/TypeScript, `===` on arrays (and objects) is
**reference equality**, not structural/value equality — two arrays with identical (even zero) contents are never
`===` unless they are literally the same object in memory. `spec.filters === NO_FILTERS` is therefore `false` for
every possible real request, no matter how many filters it has, because `spec.filters` can never be the specific
`NO_FILTERS` object — it's always a freshly-allocated array from Zod's `.default()` or the request body parse.
`isRollupEligible` now unconditionally returns `false`. Every trend query — including the two hot, stable shapes
the rollup exists for — falls to `compileTrendClickhouse`'s raw path.

This is a **pure performance regression, not a correctness bug**: `compileTrendClickhouse` still produces a
correct query for every spec (it's the general-purpose compiler; the rollup was an *optimization* for a subset of
shapes, per `docs/perf/query-shape-audit.md`'s explicit decision: "Route eligible queries... transparently — with
parity goldens... so a routed query can be proven equal to raw"). Data returned to the customer is identical
either way; only latency and ClickHouse load change. That's exactly why the incident's own evidence shows 200s
with correct-looking data and no error-rate change — only the two performance signals (p95, CPU) moved.

## Diagnostic path a senior would take
1. The `x-served-by` header is the fastest confirmation available — the repo already ships a debug signal for
   exactly this question (`rollup.ts`'s own comment: "for the transparent-routing debug header"). Capture it for
   a known-eligible query shape (plain daily count) and see it read `raw` when it should read `rollup`. This
   alone narrows the search to `isRollupEligible`/`routeTrend` before opening any file.
2. `git log -p -- packages/insights/src/rollup.ts` finds the one-day-old "readability" commit — small diffs to a
   correctness-critical boolean function are exactly what a `git blame`/`git log -p` scoped to the suspect file
   should be reached for first, before a wider search.
3. Run (or trace) `rollup.test.ts`'s first `it` block: `isRollupEligible(spec({ event: "$pageview", metric:
   "total", interval: "day" }))` should be `true`; with the bug it's `false`. That test already exists and would
   have failed pre-merge.
4. Confirm the mechanism (reference vs. value equality) rather than just reverting blind — this is the part that
   generalizes: any `=== []`/`=== {}` comparison anywhere in a codebase is a near-guaranteed bug, worth a
   grep (`grep -rn "=== \[\]\|=== {}" packages apps`) as a blast-radius check beyond this one file.

## The fix
```ts
export function isRollupEligible(spec: TrendSpec): boolean {
  return (
    spec.interval === "day" &&
    spec.filters.length === 0 &&
    spec.breakdown === undefined &&
    spec.event !== undefined
  );
}
```
Drop `NO_FILTERS` entirely. If a named constant for readability is still wanted, name the *check*, not a sentinel
value to compare against by reference: e.g. `const hasNoFilters = spec.filters.length === 0;` inline, or a small
helper `function isEmpty<T>(arr: T[]): boolean { return arr.length === 0; }` — anything that compares by value
(length, or `Array.isArray(x) && x.length === 0`), never by identity.

## Blast radius
- **Correctness:** none. `compileTrendClickhouse` handles every spec shape correctly; the bug never routes a spec
  to the wrong compiler, it only ever fails to route eligible specs to the (correct, faster) rollup compiler.
  Contrast with a *worse* variant of this bug class: if the eligibility check had been accidentally **loosened**
  (e.g., `spec.filters.length <= 1`) instead of tightened-to-impossible, filtered/breakdown queries could have
  been silently routed to `compileTrendRollup`, which ignores filters and breakdown entirely — that would be
  silent wrong data, a correctness incident, not a performance one. Worth naming in your writeup: this specific
  bug happened to fail safe (slow-but-correct) only because it failed toward the *stricter* side of eligibility;
  it is not guaranteed that every rollup-eligibility bug will be this benign.
- **Performance:** the ~70%-of-load shapes documented in `query-shape-audit.md` all move to the raw path
  simultaneously, matching the incident's p95 (`~380ms/1.4s` raw-path baselines from the audit vs. sub-rollup
  cost) and CPU signals.

## Regression test
Add/restore to `rollup.test.ts`:
```ts
it("a fresh empty-filters array is still eligible (regression: array identity is not array emptiness)", () => {
  const s = spec({ event: "$pageview", metric: "total", interval: "day" });
  expect(s.filters).not.toBe([]); // sanity: prove it's a distinct instance, the way a real request's is
  expect(isRollupEligible(s)).toBe(true);
});
```
(The existing first test case in `rollup.test.ts` already covers the observable contract and fails on the buggy
code; this addition makes the "why" — reference vs. value — explicit and hard to regress via the same mistake
under a different variable name.)

## Curriculum link
See `apprenticeship/curriculum/05-verify-before-trust.md` (verification ladder) and consider this a candidate
data point for a new central page on "reference vs. value equality footguns in JS/TS" — see this project's report
for the curriculum-needs note.
