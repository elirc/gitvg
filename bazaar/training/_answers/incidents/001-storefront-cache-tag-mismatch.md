# Sealed answer — Incident 001

## Root cause

`apps/api/src/storefront-cache.ts`, `CachedStorefrontCatalog.readForStorefront`:

```ts
return this.cache.read(
  `bazaar:v1:store:${storeId}:product:${handle}`,
  [entityTag("product", handle)],   // <-- tagged by HANDLE
  this.ttlSeconds,
  () => this.catalog.readForStorefront(storeId, handle),
);
```

`invalidateProduct`:

```ts
invalidateProduct(productId: string): Promise<readonly string[]> {
  return this.cache.invalidate([entityTag("product", productId)]);  // <-- invalidated by PRODUCT ID
}
```

`CatalogPublisher.productPublished(productId, handle, collectionIds)` calls the storefront revalidator
with `product:${productId}` (see `apps/api/src/catalog-publisher.ts`). Wire `CachedStorefrontCatalog` in as
that revalidator (or anything that calls `invalidateProduct(productId)`) and it invalidates the tag
`product:<productId>` — a tag that was **never attached to any cache entry**, because the read path tagged
entries with `product:<handle>` instead. `entityTag("product", handle)` and `entityTag("product",
productId)` are different strings whenever `handle !== productId` (true for every real product: e.g.
`p_3f81` vs `canvas-market-tote`). `TaggedCache.invalidate` looks up `tags.keysFor("product:p_3f81")`,
finds zero keys, does nothing, and reports success — no error, no log, because from the cache's point of
view an invalidation call that matches nothing isn't wrong, it's just a no-op.

The happy-path test in `storefront-cache.test.ts` never calls `invalidateProduct`, so it never exercises
the mismatch.

## Diagnostic path a senior would take

1. Confirm the repository data is correct (admin view, direct query) → isolates the bug to the cache layer,
   not the write path.
2. Check the TTL vs elapsed time (22 min vs 300s TTL) → rules out "it just hasn't expired yet," which
   points at invalidation, not caching-too-long.
3. Read the write side (`readForStorefront`) and the invalidate side (`invalidateProduct`) side by side and
   diff the exact string each builds for the tag. This is the single check that finds it: **do the tag
   builder in the read path and the tag builder in the invalidate path receive the same argument?**
4. Add a temporary log of `keysFor(tag)` result length inside `TaggedCache.invalidate` (or step through
   with a debugger) — confirms 0 keys matched, which proves the tag never existed rather than "invalidate
   was never called."

## Fix

Make both sides key off the same identifier. Two valid choices — pick one and be consistent everywhere:

- Tag by `productId` on both sides (requires `readForStorefront` to accept/receive the product's id, not
  just its handle — look up the id once via `catalog.readForStorefront`'s underlying repository call, or
  have `CatalogService.readForStorefront` return the id in `ProductCard`).
- Tag by `handle` on both sides (requires `CatalogPublisher.productPublished` / its callers to invalidate
  by `entityTag("product", handle)` instead of `productId`).

Either way, add a compile-time or runtime assertion that the tag builder used by the cache-read path and
the tag builder used by the invalidation path are literally the same function call with the same input —
not two independently-written `entityTag("product", X)` calls that can drift.

## Regression test

```ts
it("invalidates the cached product after a publish event uses the same identifier", async () => {
  const catalog = { readForStorefront: vi.fn(async () => ({ handle: "canvas-market-tote", title: "Tote", priceCents: 2400 })) };
  const cache = new CachedStorefrontCatalog(catalog, 300);
  await cache.readForStorefront("s1", "canvas-market-tote");
  await cache.invalidateProduct(/* whatever identifier CatalogPublisher actually passes */);
  catalog.readForStorefront.mockResolvedValueOnce({ handle: "canvas-market-tote", title: "Tote", priceCents: 1900 });
  const after = await cache.readForStorefront("s1", "canvas-market-tote");
  expect(after?.priceCents).toBe(1900); // fails today: returns 2400, load() never called again
});
```

## Model postmortem (5 whys style)

- The storefront served a stale price for 22+ minutes past a merchant edit.
- Because the cache invalidation call matched zero cached keys.
- Because the read path tagged entries by product handle and the invalidation path invalidated by product id.
- Because the two call sites were written independently (new caching PR vs. pre-existing publisher) and
  nothing enforced they agree on an identifier.
- Because there is no shared, single "tag for this product" helper used by every cache read and every
  cache invalidation — each call site builds its own `entityTag(...)` call by hand.
- **Systemic fix:** a single `productCacheTag(product)` helper (taking the full product record or a typed
  id, not a bare string) that every read and every invalidation must call, so a mismatch becomes a type
  error instead of a silent no-op. Add an integration test that wires the real `CatalogPublisher` to the
  real `CachedStorefrontCatalog` (finding #3 in `training/_answers/review.md`).

BUILD: UNVERIFIED (no deps installed — this is a Node/TS repo with no `node_modules`; verified by reading,
not by running `vitest`/`tsc`).
