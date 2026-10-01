# Sealed answer — Incident 002

## Root cause

`apps/api/src/personalized-storefront.ts`:

```ts
async readForStorefront(input: { storeId: string; handle: string; locale?: string; currency?: string; customerId?: string }) {
  const key = safeStorefrontCacheKey(input);   // <-- customerId is on `input`, but the helper ignores it
  return this.cache.read(key, this.ttlSeconds, async () => {
    const product = await this.catalog.readForStorefront(input.storeId, input.handle);
    ...
    const priceCents = await this.pricing.effectivePriceCents({ ..., customerId: input.customerId });
    return { ...product, priceCents };   // the PERSONALIZED price is what gets cached under that key
  });
}
```

`safeStorefrontCacheKey` (`apps/api/src/storefront-security.ts`) only reads `storeId`, `handle`, `locale`,
`currency` off its input object — it was written (correctly, for its original purpose) to keep arbitrary
request data like headers/cookies *out* of the key. It has no idea a `customerId` field exists on the
object it was passed, and TypeScript doesn't complain because the function's parameter type is a plain
object literal with those four fields, not `typeof input` — extra properties on the argument are legal.

So the cache key for `cust_vip_88`'s request and for an anonymous shopper's request to the same product
page is **identical**: `bazaar:v2:store:s1:product:wholesale-tote:en-US:USD`. Whoever's request populates
the cache first — in this incident, `cust_vip_88` at 09:13:52 — writes their *personalized* $32.00 card
into that shared slot. For the next `ttlSeconds` (300s), every other visitor, VIP or not, reads that same
cached entry and gets $32.00, because `ReadThroughCache.read` only checks "is there a value under this
key," not "does this value belong to this caller."

This is the mirror image of incident 001: there, an invalidation call used an identifier the read path
*didn't* use (too narrow a match → stale data survives). Here, the cache key is missing an identifier the
computation actually depends on (too broad a match → one customer's data leaks to another).

## Diagnostic path a senior would take

1. Notice the bug is *timing-dependent* (order of requests, not which customer made them) — that's the
   signature of a shared-cache-key bug, not a rule-evaluation bug.
2. Confirm the discount rule engine is correct in isolation (`discounts.test.ts` green) — rules out
   `evaluateDiscount`/`matchesDiscountCondition`.
3. Find the caching layer between the rule engine and the HTTP response: `PersonalizedStorefrontCatalog`.
4. Ask: "what does this cache key contain, and what does the cached value depend on?" List every input to
   `effectivePriceCents` (`storeId`, `handle`, `basePriceCents`, `customerId`) and cross-check against every
   field `safeStorefrontCacheKey` actually reads. `customerId` is in the first list, not the second — that's
   the bug, found by a mechanical diff, not a guess.
5. Reproduce: two sequential calls to `readForStorefront`, one with `customerId: "cust_vip_88"` then one
   with `customerId: undefined`, assert the second gets base price — it won't.

## Fix

Don't reuse `safeStorefrontCacheKey` for a personalized read — that helper's entire contract is "this key
is safe to share across all visitors of this page." Two real options:

- **Don't cache the personalized result at all.** Cache only the anonymous/base `ProductCard` (already
  covered by `CachedStorefrontCatalog` from incident 001), and apply `effectivePriceCents` uncached on
  every request. Pricing rule evaluation is cheap (`discounts.ts` is pure in-memory logic); the expensive
  part (the catalog read) stays cached.
- If personalized results must be cached (e.g. `effectivePriceCents` becomes an expensive remote call),
  key strictly by customer: a *new* helper that requires `customerId` as a non-optional field, with a
  distinct key prefix (e.g. `bazaar:v1:customer:<customerId>:product:<handle>`) so it can never collide
  with the anonymous key space, and a short TTL given price-sensitive data.

Either way: never let a function whose contract is "cache key safe for a shared/anonymous audience" accept
an input object that happens to also carry per-user data — extra fields being silently ignored is the
mechanism, so the real fix is making the key-builder's input type exactly the set of fields the caller is
allowed to vary the response by (no wider, no narrower).

## Regression test

```ts
it("does not serve a VIP customer's discounted price to a different customer", async () => {
  const catalog = { readForStorefront: vi.fn(async () => ({ handle: "wholesale-tote", title: "Wholesale Tote", priceCents: 4000 })) };
  const pricing = { effectivePriceCents: vi.fn(async ({ customerId }: { customerId?: string }) => customerId === "cust_vip_88" ? 3200 : 4000) };
  const store = new PersonalizedStorefrontCatalog(catalog, pricing);

  await store.readForStorefront({ storeId: "s1", handle: "wholesale-tote", customerId: "cust_vip_88" });
  const anonymous = await store.readForStorefront({ storeId: "s1", handle: "wholesale-tote" });

  expect(anonymous?.priceCents).toBe(4000); // fails today: returns 3200, the VIP price leaked
});
```

## Model postmortem (5 whys style)

- Non-VIP customers were charged the VIP discounted price for ~5 minutes at a time, repeatedly, whenever a
  VIP visit primed the cache.
- Because the cached value (personalized price) didn't match the cache key's scope (shared/anonymous).
- Because `PersonalizedStorefrontCatalog` computed a customer-specific value but cached it under a key
  built by a helper designed for customer-*independent* data (`safeStorefrontCacheKey`).
- Because that helper silently ignores unknown input fields instead of rejecting them, so passing
  `customerId` through it "compiles and looks right" without doing anything.
- Because there's no convention in this codebase distinguishing "cache key builders for shared data" from
  "cache key builders for per-user data" — they're all just functions that take an object and return a
  string.
- **Systemic fix:** name and type key-builders by their intended sharing scope (e.g. a
  `SharedCacheKey`/`PerCustomerCacheKey` branded type), and add a lint/review checklist item: *"does this
  cached value depend on anything not in the cache key?"* — the same question that would have caught
  incident 001 in the opposite direction (does the invalidation use the same key the read used?).

BUILD: UNVERIFIED (no deps installed — this is a Node/TS repo with no `node_modules`; verified by reading,
not by running `vitest`/`tsc`).
