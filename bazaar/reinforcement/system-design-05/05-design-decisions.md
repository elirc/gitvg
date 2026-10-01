# Decision record and worked design journal

## ADR: the boundary chosen for this case

**Status:** proposed teaching decision, not an approved application migration.

**Context:** A visitor browses a store in one locale and currency. An editor changes a product. Cached list/detail views converge according to an explicit freshness policy, while private or currency-dependent fields never leak through an incomplete key.

**Required invariant:** A catalog response is shared only across equivalent authorized request representations, and invalidation cannot be undone by accepting a stale in-flight fill under the proposed generation policy.

**Decision:** Document representation identity and freshness first, then add bounded cache protection appropriate to the actual deployment.

**Alternative considered:** Read the indexed authoritative catalog directly without an application cache. This simplifies freshness and invalidation, but raises database read demand and may increase latency. Choose it while measured traffic and query plans meet the target; retain correct scope in every query.

**Pitfall to reject:** Treat cache deletion plus a TTL as proof that all readers see current data, or use one key for every store/query variant.

**Cost accepted:** Generation and invalidation metadata add coordination and cleanup work; a stronger freshness promise increases origin traffic or write-path coupling.

**Revisit trigger:** Move beyond process-local sharing only when multiple processes and measured cold-miss pressure require it; re-evaluate when cache misses threaten the origin budget.

An alternative can become appropriate under a different workload or requirement. The purpose of the record is to make that change legible. A trigger should refer to measured contention, an operating requirement, a query/evaluation result, or a clear product constraint—not a preference for a more fashionable architecture.

## Worked journal: a fictional design-learning entry

The following paragraph is a teaching narrative, not a claim about the user's work or a new production incident.

My first capacity estimate assumed a 95 percent hit rate and made the database look almost idle. Repeating the same arithmetic for a cold cache changed the design conversation: origin demand jumped twentyfold. I also found that the simple in-memory fixture does not enforce TTL, so I stopped describing its tests as proof of expiry behavior. The key lesson became specifying the representation and testing the adapter actually used by the deployment.

My next step would be to turn the strongest claim into a falsifiable example. I would state the initial values, put the competing action or failure at a specific boundary, and identify what must remain unchanged. If the source already implements the desired mechanism, I would characterize that behavior and preserve its evidence rather than propose a replacement just to make the exercise look larger.

I would also separate three levels of confidence: the diagram appears coherent, the code contains a relevant mechanism, and an executed test demonstrates the claimed outcome. Each is useful, but they are not interchangeable. The capacity worksheet supplies another kind of evidence: arithmetic under explicit assumptions. It does not fill in a missing benchmark or prove a service meets a latency objective.

## Write your own decision journal

Record the first design you considered, the concrete counterexample that changed it, and the simpler boundary you can now explain. Include one downside of the chosen design. Then change a requirement—higher contention, stricter freshness, a second process, revoked access, or an unavailable dependency—and explain whether the decision still holds.

Keep the actual source observation next to any claim about existing behavior. Label proposed APIs and schemas as proposed. If you later discuss this in an interview, distinguish reading, modeling, implementation, and runtime verification, and identify the artifacts you personally produced.
