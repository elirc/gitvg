# Interviewer notes: Bazaar / Junior system-design and data-model interview

Keep this file closed during a first attempt. Accept behaviorally correct alternatives that satisfy the declared contract. Source-grounded explanations and honest limitations matter more than matching these words. Return to the [candidate round](../../rounds/06-design.md) to run a new attempt.

## How to evaluate this round

For a junior interview, a clear single-service design can be stronger than a large distributed diagram. The candidate should connect every component to a requirement and show where the authoritative decision occurs. Ask which part is needed now and which is a future response to measured pressure.

Evaluate the data model through the fixture. Can the proposed identity distinguish scopes, retries, and revisions where required? Does a uniqueness constraint or conditional update enforce the invariant at the actual write boundary? A sequence of independent reads and writes does not become atomic because it appears in one function. Conversely, do not require distributed coordination when one existing transaction is sufficient.

Walk the failure window explicitly. If an external effect can occur before local confirmation, ask how an unknown result is reconciled. If a derived read model is temporarily stale, ask what the UI communicates and how it eventually learns the authoritative result. A queue can decouple work but adds delivery, retry, and ownership questions; naming it does not answer them.

For scale, require arithmetic with labeled assumptions and units. A candidate may estimate requests per second or retained records, but should not present invented numbers as observed project performance. Observability should include the signal's writer and the action it confirms. Junior success is a coherent small design, an explicit tradeoff, and a failure story that preserves the case invariant.

## 05.6.1 — Currency is missing from the key

### Expected project reasoning

**Invariant:** A cache key must distinguish every dimension that changes its stored representation.

Include currency if the cached payload contains currency-specific data. Explain whether conversion is inside or outside the cached function before adding arbitrary dimensions. A larger key is not automatically a correct key.

**Plausible wrong approach:** Use only the search text because both responses have the same product IDs.

Use the exact starting fixture from [the candidate round](../../rounds/06-design.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.6.2 — A late loader overwrites invalidation

### Expected project reasoning

**Invariant:** A result from before invalidation must not repopulate the current generation.

Reject the stale fill under the synthetic generation contract. Then identify the atomic operation needed by the actual cache store; an in-memory counter alone does not coordinate several servers.

**Plausible wrong approach:** Delete the cache entry and assume outstanding loads disappear.

Use the exact starting fixture from [the candidate round](../../rounds/06-design.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.6.3 — Normalization merges distinct requests

### Expected project reasoning

**Invariant:** Normalize only fields whose semantics permit that equivalence.

Preserve opaque identifier case while normalizing agreed search-text or locale representations. Show both a pair that should coalesce and a pair that must stay separate.

**Plausible wrong approach:** Lowercase the entire serialized request for simplicity.

Use the exact starting fixture from [the candidate round](../../rounds/06-design.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.6.4 — Pagination skips tied prices

### Expected project reasoning

**Invariant:** Pagination ordering and cursor identity must use the same total order.

Under the exercise order (price,id), encode both fields and select strictly after that pair. Discuss changed prices and snapshot policy separately; a tie breaker alone does not freeze a moving catalog.

**Plausible wrong approach:** Use price greater than the cursor and skip B.

Use the exact starting fixture from [the candidate round](../../rounds/06-design.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.6.5 — Private content reaches a public cache

### Expected project reasoning

**Invariant:** Data-sharing scope must match the cache key and response boundary.

Separate or avoid caching the private representation under a public identity. Verify the raw payload for two contexts. A cache hit rate is not evidence of appropriate isolation.

**Plausible wrong approach:** Hide private fields in the anonymous component while keeping them in the cached payload.

Use the exact starting fixture from [the candidate round](../../rounds/06-design.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.6.6 — The cache fails during an ordinary read

### Expected project reasoning

**Invariant:** Fallback behavior must be explicit and must not silently become unbounded origin load.

Describe a permitted bypass, bounded requests, and observable cache errors if the product allows it. Distinguish this availability choice from accepting stale or cross-store data.

**Plausible wrong approach:** Catch every error and return an empty successful catalog.

Use the exact starting fixture from [the candidate round](../../rounds/06-design.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.
