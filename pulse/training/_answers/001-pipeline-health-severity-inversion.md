# INC-001 answer key (sealed)

## Root cause
`packages/shared/src/pipeline-health.ts`, `assessPipeline`'s consumer-lag block was reordered from
`if (crit) {...} else if (warn) {...}` to `if (warn) {...} else if (crit) {...}`. Because `lagWarn` (50,000) is a
strictly smaller number than `lagCrit` (250,000), and the check now runs warn-first, **the crit branch is
unreachable for any value that also satisfies the warn condition — which every critical value does** (250,000 ≥
50,000 is always true). The `else if (s.consumerLag >= t.lagCrit)` branch can now only fire for a lag that is
`>= lagCrit` but `< lagWarn`, which is impossible since `lagCrit > lagWarn`. The critical branch is dead code
after this change. `escalate()` is only ever called with `"degraded"` for any lag breach, no matter how far past
critical it goes.

This is a general footgun, not specific to this file: **when checking a value against multiple thresholds with
if/else-if, you must check the strictest (highest-severity) bound FIRST**, because else-if short-circuits on the
first true branch. The original code had this right; the "widen the warn band" PR inverted it while trying to
solve an unrelated, real problem (wanting earlier warning of lag *trending up* — a legitimate ask, solved the
wrong way: you don't get earlier warning by disabling the critical branch, you'd add a THIRD lower-severity
"trending" band beneath warn, or alert on the rate of change, not by reordering the existing two).

## Diagnostic path a senior would take
1. Notice the alert *text itself* says "warn" even while other evidence (support ticket, backlog trend) says the
   incident is severe — that mismatch is the tell, before opening any code.
2. Check `assessPipeline`'s test file first (`packages/shared/src/pipeline-health.test.ts`) — run it. It would
   fail immediately: `pipeline-health.test.ts:14` asserts
   `assessPipeline({ ...ok, consumerLag: DEFAULT_PIPELINE_THRESHOLDS.lagCrit }).status).toBe("critical")` — with
   the bug in place this returns `"degraded"`. (This repo has no `node_modules` in the training environment —
   verify by reading the code path, not by assuming the test was actually run in CI; see "what let this merge"
   below.)
3. Read `assessPipeline` top-to-bottom for the lag block specifically, and mentally execute it at
   `consumerLag = 312000`: `312000 >= 50000` is true → `escalate("degraded")` → the `else if` never runs. That's
   the whole bug in one trace.
4. Check `git log -p -- packages/shared/src/pipeline-health.ts` (or `git blame`) to find the change and its PR
   description — confirms it was an intentional-looking but backwards reorder, not a copy-paste accident, which
   changes what the postmortem action item should be (code review process gap, not "someone fat-fingered a file").

## The fix
Restore crit-first ordering for all three ladders, and add a structural guard so a review can't miss this again.
Two complementary options (the answer accepts either, or both):

```ts
if (s.consumerLag >= t.lagCrit) {
  escalate("critical");
  reasons.push(`consumer lag ${s.consumerLag} ≥ ${t.lagCrit} (critical)`);
} else if (s.consumerLag >= t.lagWarn) {
  escalate("degraded");
  reasons.push(`consumer lag ${s.consumerLag} ≥ ${t.lagWarn} (warn)`);
}
```

Structural hardening (recommended, not required to pass): extract a small helper —

```ts
function checkThreshold(value: number, warn: number, crit: number, label: string, escalate: (s: PipelineStatus) => void, reasons: string[]): void {
  if (value >= crit) { escalate("critical"); reasons.push(`${label} ${value} ≥ ${crit} (critical)`); }
  else if (value >= warn) { escalate("degraded"); reasons.push(`${label} ${value} ≥ ${warn} (warn)`); }
}
```
so the crit-first ordering only has to be correct in ONE place, and add a property-based/table test that feeds
every threshold pair (warn, crit, warn+1, crit-1, crit, crit*10) through all three signals and asserts status is
monotonically non-decreasing as the input grows — the bug class this incident represents (not just this one
instance) is "someone reorders a threshold ladder and nothing catches it."

## Regression test
Add to `pipeline-health.test.ts`:
```ts
it("a lag far past critical is never reported as merely degraded", () => {
  const h = assessPipeline({ ...ok, consumerLag: DEFAULT_PIPELINE_THRESHOLDS.lagCrit * 10 });
  expect(h.status).toBe("critical");
});
```
(The existing test at line 14 — lag at *exactly* `lagCrit` — already catches the planted bug; this incident's
real lesson is that the existing test WAS sufficient and was not run before merge. The new test hardens against a
narrower variant of the same reorder that might dodge an exact-boundary check.)

## What let this merge (postmortem paragraph)
The PR touched a pure, fully-unit-tested function with an existing test asserting the exact behavior it broke —
this should be close to unmissable in CI. The likely gap: either CI wasn't required to pass before merge for this
package, or the reviewer read the diff's *comment* ("widen the warn band... S15 follow-up") and approved on the
stated intent rather than re-deriving the control flow, or reran the tests mentally instead of actually running
`pipeline-health.test.ts`. The fix isn't just the code revert — it's confirming this package's tests are a
required, blocking CI check, and that "the PR description sounds reasonable" is never a substitute for running the
existing test suite, especially on alerting/severity logic where a false "healthy-enough" reading has an
asymmetric cost (a missed page is worse than a noisy one).

## Curriculum link
See `apprenticeship/curriculum/05-verify-before-trust.md` — this incident is a direct instance of "trust but
verify" failing at PR-review time, not at runtime.
