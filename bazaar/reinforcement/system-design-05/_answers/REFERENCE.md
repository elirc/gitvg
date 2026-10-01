# Reference reasoning: Bazaar

Attempt the [design interview](../06-interview-lab.md) first. This is one defensible direction, not a unique correct architecture or a production patch.

## The core answer

Document representation identity and freshness first, then add bounded cache protection appropriate to the actual deployment. The invariant remains: **A catalog response is shared only across equivalent authorized request representations, and invalidation cannot be undone by accepting a stale in-flight fill under the proposed generation policy.**

Define the cached function before defining its key. If the payload includes store-specific, localized, or currency-specific data, those dimensions affect sharing. If a conversion occurs after a neutral cached result is read, currency might belong outside that inner key. Private representations need their own boundary rather than a frontend decision to hide fields.

Choose a freshness contract per endpoint. A public browsing page may tolerate a bounded stale interval, while a final inventory or price acceptance decision must use its authoritative contract. Stale-while-revalidate is not a universal instruction to serve old values for every operation. The inspected package contains several policies; naming the class does not establish which one a caller uses.

Protect against the late-fill race in the proposed design by associating loads with a generation and accepting a fill only if the generation still matches. In a shared remote store, comparison and publication need an appropriate atomic boundary. A process-local SingleFlight reduces duplicate loads only within that process and key scope.

When the cache is unavailable, decide whether an origin bypass is permitted, how it is bounded, and what overload response protects the origin. A cold cache can be a much larger load event than the normal miss rate suggests. An empty successful response is not an honest fallback for an unavailable catalog unless the contract explicitly says so.

## The failure answer must name the boundary

Hold a loader unresolved across a write/invalidation, then release it and inspect the accepted generation. Repeat with two cache clients if claiming cross-process behavior. Test an origin outage separately from a cache outage; returning a stale value and returning an empty catalog are materially different contracts.

Reject an explanation that replaces this with a technology name. A queue does not by itself decide ownership, a transaction does not automatically include an external effect, and a cache key does not enforce authorization. Ask the learner to put the failure between two concrete steps and show the accepted, rejected, and unchanged state.

## Capacity and tradeoff answer

The cold-cache case is20 times the warm miss load in this arithmetic. It does not predict actual database capacity. Use a bounded origin concurrency policy, a measured query plan, and a recovery exercise before promising an availability target. Separate aggregate hit rate from a single hot product or store.

The accepted cost is: Generation and invalidation metadata add coordination and cleanup work; a stronger freshness promise increases origin traffic or write-path coupling. The revisit trigger is: Move beyond process-local sharing only when multiple processes and measured cold-miss pressure require it; re-evaluate when cache misses threaten the origin budget.

Accept alternatives that meet the same clarified contract and expose their costs. Do not reward unnecessary components or a fabricated production traffic number. The strongest follow-up asks what requirement would make this answer wrong and how the candidate would detect that change.

## What counts as completion

The learner can explain one happy path, one competing or failed path, the authoritative data identity, and one calculation with units. They can name the difference between inspected source and proposed design. An application guarantee still needs the corresponding runtime evidence. Historical tests remain historical; no new application verification is implied by reading these notes.
