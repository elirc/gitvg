# Boundary lessons: Cache-key identity and late-fill races

## A cache key is a claim of equivalence

Trace the storefront projection and list every input that can affect its result: store, product identity, locale, currency, and any customer-specific context actually used. Two requests sharing a key claim their cached representations are interchangeable. That claim must be justified by dependencies, not by a desire to improve hit rate.

The canonical-key lab uses only public catalog search dimensions. It normalizes locale/currency and search whitespace under an explicit policy. It does not prove that all search systems are case-insensitive or that personalized prices can share a public key. Preserve the application’s real semantics when comparing contracts.

## Canonicalization can lose information

Consider concatenating store and query with a colon. If values contain delimiters, two different input tuples can collide unless components are encoded. A structured array serialized as JSON avoids that particular ambiguity, but the chosen dimensions still need to be correct. Perfect encoding cannot repair an omitted tenant or currency.

Now examine unknown query parameters. Tracking parameters may safely be ignored for a public projection, while a newly added availability filter may change results. An allowlist requires maintenance and tests whenever the endpoint’s dependency set changes. A normalized key is part of a compatibility contract, especially during deploys where two versions run together.

## Invalidation can race with a cache fill

Draw: reader starts loading price 100; administrator changes it to 120; cache invalidates; old reader finishes and stores 100. TTL and correct tags can both exist while this stale refill remains possible. Invalidation deleted an entry, but did it revoke permission for an already-running load to populate that entry?

The second lab assigns a generation to each key. A loader captures the generation before reading and may fill only if it still matches. Invalidation increments generation even if no value is currently cached. This solves a specific in-process race in the model, not distributed coordination across independent instances.

## Choose the real guarantee

A generation check stored only in one process does not coordinate with another process using the same remote cache. Atomic comparison and write, domain versioning, or a different consistency design may be needed. Identify whether the actual app even wires the cache before designing distributed guarantees for an unused library. Keep the original TTL adapter exercise as a separate contract.

## Make the boundary visible

For each source trace, record the caller, input representation, validation, state owner, returned value, and visible user consequence. Put a question mark beside every arrow you inferred rather than located. Resolve one question by reading its caller and one by proposing a focused test. A diagram full of accurate filenames can still miss an unhandled outcome.

End with three sentences: the invariant, the failure that would violate it, and the smallest observation that would detect the violation. Use [the source map](README.md) to keep this exercise attached to the actual repository.
