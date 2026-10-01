# Incident 001 — Storefront still shows an old price 20 minutes after the merchant fixed it

**Branch:** `training/incidents/001-storefront-cache-tag-mismatch`
**Severity:** SEV-2 (customer-facing price mismatch, no data loss)

## Alert

> **PagerDuty — Bazaar Storefront**
> Merchant support ticket #4821: "Customer says checkout shows $24.00 for
> `canvas-market-tote` but our admin panel shows $19.00. We fixed the price 22 minutes ago."
> On-call confirms: `apps/admin` catalog view shows `priceCents: 1900`. Storefront product page
> (`CachedStorefrontCatalog.readForStorefront("s1", "canvas-market-tote")`) still returns `priceCents: 2400`.

## What's known

- The merchant edited the product price at `14:03:10Z` via the admin flow. Admin reads are uncached
  (`CatalogService.listForAdmin`, doc comment: *"Merchants always read the fresh record, including drafts"*)
  and correctly show $19.00 immediately.
- The storefront path goes through `CachedStorefrontCatalog` (`apps/api/src/storefront-cache.ts`), added
  in the PR titled *"perf(api): cache storefront product reads with TaggedCache"*.
- `CatalogPublisher.productPublished(productId, handle, collectionIds)` (`apps/api/src/catalog-publisher.ts`)
  is the existing hook that's supposed to fire on every merchant edit and invalidate the storefront cache.
  Logs show it *did* fire at `14:03:11Z` with no thrown error.
- The cache's configured TTL for the `product` path is 300s (`packages/cache/src/policy.ts`). 22 minutes
  is 8x that TTL. A plain TTL expiry would have self-healed after 5 minutes; this hasn't.
- Re-reading the same handle from a cold process (e.g. a freshly deployed pod) immediately shows the
  correct $19.00 — the *repository* data is right. Only warm caches on long-lived pods stay wrong.

## Your task

1. Reproduce the stale read using the test harness in `apps/api/src/storefront-cache.test.ts` as a
   starting point (it currently only tests the happy-path cache hit).
2. Find the root cause. Don't guess — trace exactly what identifier the cache was written under and what
   identifier the invalidation call used.
3. Write the fix as a small diff (don't rewrite the cache library).
4. Write a regression test that would have caught this before it shipped.

No hints below this line. Sealed reference: `training/_answers/incidents/001-storefront-cache-tag-mismatch.md`.
