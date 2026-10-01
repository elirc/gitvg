# Interviewer notes: Bazaar / Project explanation and behavioral interview

Keep this file closed during a first attempt. Accept behaviorally correct alternatives that satisfy the declared contract. Source-grounded explanations and honest limitations matter more than matching these words. Return to the [candidate round](../../rounds/08-behavioral.md) to run a new attempt.

## How to evaluate this round

Evaluate ownership and reasoning, not polish alone. The candidate should distinguish reading existing code, completing a teaching lab, writing a proposed test, and verifying an application change. Those are all useful activities, but they support different claims. Ask which exact artifact demonstrates the candidate's own work.

A good explanation connects the technical choice to a user consequence. It names one invariant, one rejected alternative, and one observation that supports the decision. It does not spend most of the time listing libraries. When discussing a mistake, the candidate can describe an incorrect prediction from a real practice exercise and how a counterexample changed it; an invented production incident is unnecessary.

For disagreement, ask how the candidate would separate a product-policy question from a code-correctness question. The response should invite a concrete example or acceptance criterion rather than appeal to seniority or a tool's output. For uncertainty, a bounded verification plan is better than pretending an unrun integration check passed.

Score the answer on specificity, ownership accuracy, tradeoff reasoning, evidence, and reflection. Do not award a strong score merely for using a familiar story framework. Junior success is an honest, understandable explanation that survives two follow-up questions. End by asking what assumption would make the chosen approach wrong; the candidate should be able to revise the plan without abandoning the invariant or inflating the evidence.

## 05.8.1 — Currency is missing from the key

### Expected project reasoning

**Invariant:** A cache key must distinguish every dimension that changes its stored representation.

Include currency if the cached payload contains currency-specific data. Explain whether conversion is inside or outside the cached function before adding arbitrary dimensions. A larger key is not automatically a correct key.

**Plausible wrong approach:** Use only the search text because both responses have the same product IDs.

Use the exact starting fixture from [the candidate round](../../rounds/08-behavioral.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.8.2 — A late loader overwrites invalidation

### Expected project reasoning

**Invariant:** A result from before invalidation must not repopulate the current generation.

Reject the stale fill under the synthetic generation contract. Then identify the atomic operation needed by the actual cache store; an in-memory counter alone does not coordinate several servers.

**Plausible wrong approach:** Delete the cache entry and assume outstanding loads disappear.

Use the exact starting fixture from [the candidate round](../../rounds/08-behavioral.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.8.3 — Normalization merges distinct requests

### Expected project reasoning

**Invariant:** Normalize only fields whose semantics permit that equivalence.

Preserve opaque identifier case while normalizing agreed search-text or locale representations. Show both a pair that should coalesce and a pair that must stay separate.

**Plausible wrong approach:** Lowercase the entire serialized request for simplicity.

Use the exact starting fixture from [the candidate round](../../rounds/08-behavioral.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.8.4 — Pagination skips tied prices

### Expected project reasoning

**Invariant:** Pagination ordering and cursor identity must use the same total order.

Under the exercise order (price,id), encode both fields and select strictly after that pair. Discuss changed prices and snapshot policy separately; a tie breaker alone does not freeze a moving catalog.

**Plausible wrong approach:** Use price greater than the cursor and skip B.

Use the exact starting fixture from [the candidate round](../../rounds/08-behavioral.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.8.5 — Private content reaches a public cache

### Expected project reasoning

**Invariant:** Data-sharing scope must match the cache key and response boundary.

Separate or avoid caching the private representation under a public identity. Verify the raw payload for two contexts. A cache hit rate is not evidence of appropriate isolation.

**Plausible wrong approach:** Hide private fields in the anonymous component while keeping them in the cached payload.

Use the exact starting fixture from [the candidate round](../../rounds/08-behavioral.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 05.8.6 — The cache fails during an ordinary read

### Expected project reasoning

**Invariant:** Fallback behavior must be explicit and must not silently become unbounded origin load.

Describe a permitted bypass, bounded requests, and observable cache errors if the product allows it. Distinguish this availability choice from accepting stale or cross-store data.

**Plausible wrong approach:** Catch every error and return an empty successful catalog.

Use the exact starting fixture from [the candidate round](../../rounds/08-behavioral.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to catalog service and cache key/invalidation contract and which belongs to the catalog list and product detail. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.
