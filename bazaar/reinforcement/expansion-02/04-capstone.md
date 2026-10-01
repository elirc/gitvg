# A bounded application change

## Story: document and test the catalog cache contract

Choose one real public catalog projection. List its output dependencies and identify the actual loader/cache adapter path. If the library remains unwired, produce a focused integration proposal and characterize the uncached behavior first rather than claiming a cache bug was reproduced in the application.

Define key normalization and namespace version. Add equivalent-input cases and different-output cases: whitespace-equivalent search, locale/currency normalization, distinct stores, and an input whose personalization must bypass or use another cache family. Do not extend the public helper to silently drop private context.

For stale refills, propose where domain revision or generation can be compared atomically. Demonstrate the in-process mechanism with controlled promises; then state the additional requirement for the real adapter or multiple instances. Keep expiry tests from the first block intact.

Acceptance includes a price update racing a load, invalidation of a missing key, a failed loader, and an old client/key namespace during a rolling change. Exclude broad caching of every endpoint. Deliver one contract and the smallest wiring or regression change supported by the source.

## Delivery contract

Produce a one-page proposal, an acceptance table, a focused practice diff, and a verification note. If the relevant code already behaves correctly, deliver the missing regression or characterization evidence instead of rewriting it. If setup is blocked, deliver the proposed diff and precise reproduction plan with runtime status pending; do not mark the capstone implemented.

Before accepting an agent's patch, explain the smallest failing example yourself. Limit its allowed files, name an excluded adjacent feature, and ask it to list assumptions. Review the whole diff, including removed assertions and changed defaults. Your final explanation must distinguish the application's existing guarantees from the new teaching model's choices.

Completion requires a before/after example visible at the right boundary, one unrelated behavior preserved, and one limitation stated plainly. “All tests pass” is not sufficient if the relevant case was never in the suite. End with a 90-second explanation aimed at a teammate who did not see these exercises.
