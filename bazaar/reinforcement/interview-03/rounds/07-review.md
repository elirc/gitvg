# Bazaar: Code-review and take-home defense

Work one case at a time in approximately 30 minutes. These are six distinct scenarios viewed through this interview round. Select a case you have not recently rehearsed. The [source map](../README.md), [scorecard](../SCORECARD.md), and [project defense](../PROJECT-DEFENSE.md) support your attempt. Afterward use the [separate interviewer notes](../_interviewer/rounds/07-review.md).

## How to run this round

Imagine a pull request claims to solve this case. Write a small deliberately flawed snippet in your practice notes using the tempting shortcut, then review it. Keep deliberate defects outside application code. The review must identify an input that fails, the user consequence, and the smallest contract-preserving change.

Separate correctness, compatibility, security or scope, test coverage, and style. Label a blocking issue with the violated invariant. Label an optional preference as a suggestion rather than presenting it as a defect. Check whether the patch changes a default, removes an assertion, or broadens access while apparently simplifying the code.

The interviewer will defend the patch with a passing happy-path test. Supply a counterexample and explain which layer should catch it. Then reverse roles: defend your own proposed change against a reviewer who prefers another valid implementation. Compare behavior and evidence rather than arguing that your code resembles a familiar pattern.

Deliver three review comments and a short PR description. Each comment should be actionable without rewriting the entire project. The description should lead with the concrete behavior change, identify focused validation, and leave unrun checks explicit.

## 05.7.1 — Currency is missing from the key

**Scenario.** Two storefront requests share a cache key even though one requests USD and the other EUR. A cache hit returns a well-formed but inappropriate response.

**Starting fixture.** store=S; q=shoe; locale=en-us; currencies USD then EUR.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.7.2 — A late loader overwrites invalidation

**Scenario.** A catalog loader reads an old snapshot; an editor changes the product and invalidates the cache; the old loader completes afterward.

**Starting fixture.** Loader captures generation2; invalidation advances3; old fill arrives for2.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.7.3 — Normalization merges distinct requests

**Scenario.** A key normalizer lowercases every request field, including an opaque store identifier whose case may be significant.

**Starting fixture.** Store IDs Ab and ab are distinct by the exercise contract.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.7.4 — Pagination skips tied prices

**Scenario.** A page cursor contains only price. Several products have the same price, so the next page cannot distinguish already returned rows from unseen ties.

**Starting fixture.** A=100 cents; B=100; C=200; first page ends at A.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.7.5 — Private content reaches a public cache

**Scenario.** A personalized catalog result is cached under the public key. A later anonymous visitor receives fields intended for another context.

**Starting fixture.** Authenticated response includes private offer; anonymous request hits same entry.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.7.6 — The cache fails during an ordinary read

**Scenario.** The cache backend is unavailable while the catalog database is still reachable. Product requirements must decide whether reads can fall back and what load that creates.

**Starting fixture.** Cache get rejects; database read succeeds; request volume is synthetic and bounded.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.
