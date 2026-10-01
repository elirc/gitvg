# Bazaar: Project explanation and behavioral interview

Work one case at a time in approximately 25 minutes. These are six distinct scenarios viewed through this interview round. Select a case you have not recently rehearsed. The [source map](../README.md), [scorecard](../SCORECARD.md), and [project defense](../PROJECT-DEFENSE.md) support your attempt. Afterward use the [separate interviewer notes](../_interviewer/rounds/08-behavioral.md).

## How to run this round

Use this case to practice explaining technical work to a teammate and then to a non-specialist. If you have not personally implemented or investigated it, present it as a study or design exercise. Do not turn the supplied scenario, another author's implementation, or a reference answer into a fabricated personal achievement.

Prepare a ninety-second account: the user's problem, your actual role, the constraint, a decision you made or would test, the evidence you observed, and a remaining limitation. For a hypothetical case, use conditional language throughout and state the experiment you would run. Avoid invented users, performance gains, outages, revenue, or team conflicts.

The interviewer will ask why you rejected an alternative, what feedback changed your mind, and what you would do with one more day. Answer with the case's concrete input and boundary. If you do not know a detail, explain how you would verify it instead of substituting a confident generic story.

Deliver a short spoken answer, an evidence ledger with source/experiment links, and two follow-up answers. Practice a version for a frontend interviewer and one for a backend interviewer while keeping the underlying facts identical.

## 05.8.1 — Currency is missing from the key

**Scenario.** Two storefront requests share a cache key even though one requests USD and the other EUR. A cache hit returns a well-formed but inappropriate response.

**Starting fixture.** store=S; q=shoe; locale=en-us; currencies USD then EUR.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.8.2 — A late loader overwrites invalidation

**Scenario.** A catalog loader reads an old snapshot; an editor changes the product and invalidates the cache; the old loader completes afterward.

**Starting fixture.** Loader captures generation2; invalidation advances3; old fill arrives for2.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.8.3 — Normalization merges distinct requests

**Scenario.** A key normalizer lowercases every request field, including an opaque store identifier whose case may be significant.

**Starting fixture.** Store IDs Ab and ab are distinct by the exercise contract.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.8.4 — Pagination skips tied prices

**Scenario.** A page cursor contains only price. Several products have the same price, so the next page cannot distinguish already returned rows from unseen ties.

**Starting fixture.** A=100 cents; B=100; C=200; first page ends at A.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.8.5 — Private content reaches a public cache

**Scenario.** A personalized catalog result is cached under the public key. A later anonymous visitor receives fields intended for another context.

**Starting fixture.** Authenticated response includes private offer; anonymous request hits same entry.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 05.8.6 — The cache fails during an ordinary read

**Scenario.** The cache backend is unavailable while the catalog database is still reachable. Product requirements must decide whether reads can fall back and what load that creates.

**Starting fixture.** Cache get rejects; database read succeeds; request volume is synthetic and bounded.

Your user is a storefront visitor or catalog editor; the affected surface is the catalog list and product detail. Keep store, locale, currency, and public/private view visible in the model. The user-facing operation is to read a catalog page or invalidate changed content.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace catalog service and cache key/invalidation contract. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.
