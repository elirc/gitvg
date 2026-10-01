# TECHNICAL_QUESTIONS — Bazaar (10)

All reference real files in this repo. No generic definitions — answer against this codebase.

1. **`packages/cache/src/index.ts`'s `TaggedCache.read` calls `this.tags.attach(key, entryTags)` on every
   read, even cache hits.** Why is that necessary rather than only attaching tags on a miss? What would
   break if you moved the `attach` call inside `ReadThroughCache.read`'s miss branch instead?

2. In `ProtectedReadThroughCache` (`packages/cache/src/index.ts`), `SingleFlight.run` collapses concurrent
   misses to one origin load. Walk through what happens to the 9,999 *other* callers in the
   "10,000-reader flash-sale expiry" test in `index.test.ts` while the 1 real load is in flight — where do
   they wait, and what do they get back?

3. `StaleWhileRevalidateCache.read` has three branches based on `now` vs `entry.freshUntil` vs
   `entry.staleUntil`. Describe what a caller receives in each branch, and explain why the third branch
   (past `staleUntil`) does *not* return the stale value even though the entry still exists in the store.

4. Incident 001 was a cache key/tag *mismatch* between a read path and a write path written in different
   files. Design a code-level guardrail (not a process rule) that would make this specific class of bug a
   compile error or a failing test, rather than a silent no-op.

5. `cachePolicy` in `packages/cache/src/policy.ts` marks `admin` reads `cache: false` with a comment citing
   "measuring showed no useful shared hit rate." If you inherited this repo and needed to actually validate
   that claim, what would you instrument, and where (which function, which metric)?

6. Incident 002's fix proposes two options: (a) never cache the personalized read, applying
   `effectivePriceCents` on every request, or (b) key the cache strictly per customer. Argue for each, then
   say which you'd ship first and why, given `discounts.ts`'s `evaluateDiscount` is pure in-memory logic
   today.

7. `safeStorefrontCacheKey` (`apps/api/src/storefront-security.ts`) explicitly excludes arbitrary headers,
   cookies, host values, and forwarded IPs from the cache key, with a comment explaining why. Name one
   category of data that's *safe* to omit from a cache key (doesn't change the response) and one that
   looks safe but isn't (see incident 002) — how do you tell them apart before shipping?

8. `CatalogPublisher.productPublished(productId, handle, collectionIds)` (`apps/api/src/catalog-publisher.ts`)
   invalidates tags for the collections passed in. `training/_answers/review.md` finding #2 argues this
   misses invalidating a collection a product was just *removed* from. Sketch the smallest change to this
   function's signature or its caller that closes that gap without a full rewrite.

9. `HotSetWarmer` (`packages/cache/src/warming.ts`) and `TrendWarmer` (`packages/cache/src/trend-warming.ts`)
   both exist, are tested, and are unused by any app in this repo. If you were asked to wire one of them
   in ahead of a flash sale (see `apps/api/src/flash-sale.test.ts` / `black-friday-drill.test.ts` for the
   traffic shape), which one fits a *known, scheduled* spike better, and which fits an *organic* trending
   product better? Why?

10. Both incidents in this batch are one-line-diff bugs (`entityTag("product", handle)` vs `entityTag(
    "product", productId)`; a helper silently dropping a `customerId` field). What's one code review
    *question* — not a rule — that would catch both, asked generically about any cache-touching diff?
