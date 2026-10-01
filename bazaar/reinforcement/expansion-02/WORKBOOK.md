# Transfer workbook: Bazaar

Complete one variation per short session. Write your first answer without an agent or answer key, then revise it after checking source or running a small experiment. For each variation, supply a concrete input, predicted result, invariant, and test boundary. A paragraph repeating a general principle does not complete the exercise.

## Variation 1: Delimiter collision

Construct two tuples that collide under naive colon concatenation. Explain why structured serialization solves that encoding problem but cannot detect a missing business dimension.

## Variation 2: Case-sensitive identity

Locale tags are case-normalized by the lab; store IDs are not. Give a fixture showing why applying one blanket lowercase operation changes the identity contract.

## Variation 3: Empty cache invalidation

No value is cached when an update occurs, but a load is pending. Explain why invalidation must still advance generation and which test detects skipping that step.

## Variation 4: Two invalidations

Capture generation 0, invalidate twice, then fill with the old token. Predict the result and compare an equality check with a fragile “last version plus one” rule.

## Variation 5: Two processes

Process A invalidates its local generation while process B fills a shared remote cache using its own generation. State what the model failed to coordinate and propose a storage-level guarantee.

## Variation 6: Loader failure

A loader fails after capturing a token. Should the failure create a cached value, advance generation, or leave the key empty? Define the actual adapter policy and avoid treating errors as ordinary product data.

## Review without an answer key

Choose two variations and exchange them with a reviewer, or ask an agent to challenge only your assumptions. Require a counterexample, not a rewritten solution. Record the strongest objection, whether you accepted it, and the evidence that settled it. Keep disagreements about product policy separate from disagreements about code behavior.

## Retrieval schedule and score

Tomorrow, reproduce one transition or boundary table from memory. In seven days, write an edge test without reading the reference. In three weeks, transfer the idea to a different project and identify the assumption that changes.

Score 0–2 each for source tracing, lab A, lab B, application evidence, and explanation. A 2 requires your own counterexample and supporting observation; a 1 means a correct explanation without independent evidence; a 0 means missing or incorrect. Target 8/10, but leave application work pending if you did not run it. Scores describe this exercise, not a professional seniority level.

Record: date; commit/worktree context; original prediction; observation; revised rule; verification still pending; next repetition date. Human mastery is **not assessed** until you provide this evidence.
