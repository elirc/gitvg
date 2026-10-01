# Transfer the idea into Bazaar

## Contract tests for an adapter

Design an async adapter-contract suite for the actual CacheStore interface. Separate required guarantees from fake limitations. Include fresh hit, miss, falsy value, replacement, delete, and expiry. If the in-memory fake intentionally has no expiry, document that limit in your exercise evidence instead of claiming TTL behavior was tested.

Choose between a clock-aware fake for unit tests and a real adapter integration test for expiration. Explain which guarantees each can establish. Do not replace the fake everywhere just because it is simpler to test; inspect its callers and purpose first.

Then trace one storefront read end to end. If the cache package remains unused there, your correct conclusion is “unit-tested library, not verified application caching.” Propose the smallest integration seam and a test that counts actual loader calls, but keep this as a separate practice change.

Deliver: expiry boundary table, a fake-versus-real capability table, an adapter test plan, and a wiring diagram with evidence for every real arrow.

## Review a proposed change

An agent writes `await sleep(2100)` and one assertion after a two-second TTL, then declares Redis caching verified while using InMemoryCacheStore. Identify the adapter mismatch, missing exact boundary, and unsupported integration claim. Ask for a deterministic unit test plus a separate adapter-level check where appropriate.

## Evidence boundary

Work in your own practice branch or isolated workspace and inspect existing changes first. Do not switch or reset the owner's working tree. Describe any uncommitted source your exercise depends on; a worktree from HEAD does not include it. Use the existing package scripts after reading their targets. Run one repository at a time, with disposable fixtures for data tests. The authoring pass supplied exercises, not these application changes.

For a TS repository, sketch the input/output types and one discriminated union before implementation. Name which invalid input still needs runtime validation. For GitJira's JS code, use its existing JSDoc/shared-schema conventions instead of converting the app to TypeScript.
