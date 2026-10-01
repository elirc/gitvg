# Bazaar: JavaScript reasoning and live coding

Work one case at a time in approximately 30 minutes. These are six distinct scenarios viewed through this interview round. Select a case you have not recently rehearsed. The [source map](../README.md), [scorecard](../SCORECARD.md), and [project defense](../PROJECT-DEFENSE.md) support your attempt. Afterward use the [separate interviewer notes](../_interviewer/rounds/01-javascript.md).

## How to run this round

You are pairing on a small helper around this case. First restate the input/output contract, including whether inputs are already validated. Turn the fixture into a literal JavaScript value. Write the smallest function signature that represents one decision; keep I/O outside it. Explain the baseline approach before optimizing.

Use the first five minutes to clarify identity, ordering, mutation, and the result for an empty input. Spend fifteen minutes implementing or writing executable pseudocode, then reserve ten minutes for examples and follow-up questions. Speak when you make a decision or encounter uncertainty; narrating every keystroke obscures the reasoning.

The interviewer will change one assumption: duplicate identity, a missing field, a reordered input, or a shared nested reference. Predict the result before editing your code. Explain whether the change violates a precondition or reveals an unhandled valid case. Compare a linear scan with an indexed approach and count the index's space cost. Do not claim constant-time end-to-end behavior merely because one Map lookup is efficient.

Submit your function, two worked traces, three assertions, and a complexity explanation. If the domain needs persistence, identify the boundary your pure function leaves unproved.

## 05.1.1 — Currency is missing from the key

**Scenario.** Two storefront requests share a cache key even though one requests USD and the other EUR. A cache hit returns a well-formed but inappropriate response.

**Starting fixture.** store=S; q=shoe; locale=en-us; currencies USD then EUR.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.1.2 — A late loader overwrites invalidation

**Scenario.** A catalog loader reads an old snapshot; an editor changes the product and invalidates the cache; the old loader completes afterward.

**Starting fixture.** Loader captures generation2; invalidation advances3; old fill arrives for2.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.1.3 — Normalization merges distinct requests

**Scenario.** A key normalizer lowercases every request field, including an opaque store identifier whose case may be significant.

**Starting fixture.** Store IDs Ab and ab are distinct by the exercise contract.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.1.4 — Pagination skips tied prices

**Scenario.** A page cursor contains only price. Several products have the same price, so the next page cannot distinguish already returned rows from unseen ties.

**Starting fixture.** A=100 cents; B=100; C=200; first page ends at A.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.1.5 — Private content reaches a public cache

**Scenario.** A personalized catalog result is cached under the public key. A later anonymous visitor receives fields intended for another context.

**Starting fixture.** Authenticated response includes private offer; anonymous request hits same entry.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.1.6 — The cache fails during an ordinary read

**Scenario.** The cache backend is unavailable while the catalog database is still reachable. Product requirements must decide whether reads can fall back and what load that creates.

**Starting fixture.** Cache get rejects; database read succeeds; request volume is synthetic and bounded.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.
