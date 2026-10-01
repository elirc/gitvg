# Tests that reject a plausible wrong implementation

## Scenario: the cache is fresh but the price is old

Synthetic timeline: at t0 a loader begins on generation 0; t1 an admin update commits; t2 invalidation increments to 1; t3 the old loader returns price 100 and tries to store it with a brand-new TTL. A “fresh until” timestamp can now look correct while the value is obsolete.

Build a controlled sequence without timers: capture token; invalidate; attempt fill. Contrast with capture token; fill; invalidate. The outcomes should differ at the fill step but both should end without trusting stale data. Add two invalidations before the old fill to prove the logic is equality, not a one-step subtraction assumption.

## Scenario: a better hit rate hides a key collision

The new helper lowercases everything, including case-sensitive store IDs, and removes currency to improve reuse. A cache benchmark reports fewer loader calls. Write a correctness counterexample before measuring performance. Track the actual output dependency, not just whether two strings look similar.

Inspect public and personalized call sites separately. A key test proves serialization; an endpoint test proves that the correct key family is used for the response being cached.

## Investigation method

Start with two competing hypotheses. For each, predict an observation that would be different if it were true. Inspect the smallest relevant boundary before editing. Preserve the original failing input and record whether you observed a symptom, reproduced a mechanism, or merely reasoned about it.

Build three layers of evidence: a pure contract case; the real module or adapter with controlled dependencies; and one user-visible or database-visible outcome. State explicitly which layers you ran. Avoid replacing the boundary under investigation with a mock that already assumes the desired answer.

For timing cases, control a clock or promise rather than sleeping. For data cases, include at least two organizations or two independent entities where relevant. For mutation cases, assert both the returned outcome and unchanged unrelated state. Include a negative test that would reject the tempting shortcut named in the scenario.

After the first passing fix, introduce one small wrong variation in your own lab solution, run the relevant check, and revert only that variation. Keep the failing assertion as evidence that the test can detect the mechanism. Do not seed defects in the application's main working tree.

Write a short handoff: symptom; reproduction input; confirmed cause or remaining hypotheses; smallest change; tests actually run; remaining integration risk. A reviewer should be able to resume without reading your entire chat history.
