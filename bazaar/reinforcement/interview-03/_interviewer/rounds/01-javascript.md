# Interviewer notes: Bazaar / JavaScript reasoning and live coding

Keep this file closed during a first attempt. Accept behaviorally correct alternatives that satisfy the declared contract. Source-grounded explanations and honest limitations matter more than matching these words. Return to the [candidate round](../../rounds/01-javascript.md) to run a new attempt.

## How to evaluate this round

A strong solution separates representation from policy. The candidate names the identity used by the algorithm, constructs a new result when required, and states whether order is meaningful. They work through the supplied fixture before introducing an abstraction. Accept another implementation when it satisfies the same contract; matching a reference's variable names earns no credit.

Ask the candidate to point at the line that enforces the case invariant. If they cannot, give a counterexample rather than the answer. A nested object spread, an array sort, or a callback closing over an older value can each be correct or incorrect depending on ownership. The explanation should identify the actual alias or timeline, not recite a blanket rule about immutability or closures.

For testing, require an ordinary input, a boundary input, and a case that rejects the tempting shortcut below. An assertion that only checks array length is insufficient when identity or order is the issue. Frozen fixtures can catch some mutations; they do not prove database isolation or protect mutable state in another process.

Score correctness, clarity, and test discrimination separately. Junior-level success means a correct small solution with honest limitations, not inventing a general library. If time expires, a precise unfinished branch and useful test are stronger evidence than an unsupported claim that the solution is complete. Follow up by asking which input dimension changes the runtime and what new contract would justify a more complex data structure.

## 05.1.1 — Currency is missing from the key

### Expected project reasoning

**Invariant:** A cache key must distinguish every dimension that changes its stored representation.

Include currency if the cached payload contains currency-specific data. Explain whether conversion is inside or outside the cached function before adding arbitrary dimensions. A larger key is not automatically a correct key.

**Plausible wrong approach:** Use only the search text because both responses have the same product IDs.

Use the exact starting fixture from [the candidate round](../../rounds/01-javascript.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.1.2 — A late loader overwrites invalidation

### Expected project reasoning

**Invariant:** A result from before invalidation must not repopulate the current generation.

Reject the stale fill under the synthetic generation contract. Then identify the atomic operation needed by the actual cache store; an in-memory counter alone does not coordinate several servers.

**Plausible wrong approach:** Delete the cache entry and assume outstanding loads disappear.

Use the exact starting fixture from [the candidate round](../../rounds/01-javascript.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.1.3 — Normalization merges distinct requests

### Expected project reasoning

**Invariant:** Normalize only fields whose semantics permit that equivalence.

Preserve opaque identifier case while normalizing agreed search-text or locale representations. Show both a pair that should coalesce and a pair that must stay separate.

**Plausible wrong approach:** Lowercase the entire serialized request for simplicity.

Use the exact starting fixture from [the candidate round](../../rounds/01-javascript.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.1.4 — Pagination skips tied prices

### Expected project reasoning

**Invariant:** Pagination ordering and cursor identity must use the same total order.

Under the exercise order (price,id), encode both fields and select strictly after that pair. Discuss changed prices and snapshot policy separately; a tie breaker alone does not freeze a moving catalog.

**Plausible wrong approach:** Use price greater than the cursor and skip B.

Use the exact starting fixture from [the candidate round](../../rounds/01-javascript.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.1.5 — Private content reaches a public cache

### Expected project reasoning

**Invariant:** Data-sharing scope must match the cache key and response boundary.

Separate or avoid caching the private representation under a public identity. Verify the raw payload for two contexts. A cache hit rate is not evidence of appropriate isolation.

**Plausible wrong approach:** Hide private fields in the anonymous component while keeping them in the cached payload.

Use the exact starting fixture from [the candidate round](../../rounds/01-javascript.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.1.6 — The cache fails during an ordinary read

### Expected project reasoning

**Invariant:** Fallback behavior must be explicit and must not silently become unbounded origin load.

Describe a permitted bypass, bounded requests, and observable cache errors if the product allows it. Distinguish this availability choice from accepting stale or cross-store data.

**Plausible wrong approach:** Catch every error and return an empty successful catalog.

Use the exact starting fixture from [the candidate round](../../rounds/01-javascript.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.
