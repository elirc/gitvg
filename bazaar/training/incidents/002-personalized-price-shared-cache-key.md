# Incident 002 — A VIP discount is showing up on the public product page

**Branch:** `training/incidents/002-personalized-price-shared-cache-key`
**Severity:** SEV-1 (revenue leak — undiscounted customers get a discounted price; also a possible
contract breach if the VIP price is customer- or region-specific and confidential)

## Alert

> **Slack #storefront-incidents**
> Finance: "We're seeing `wholesale-tote` (list price $40.00) sell at $32.00 to *non-wholesale* customers
> starting ~09:14 UTC today. Order export shows 340 orders at $32.00 from customers who aren't in the
> `wholesale-vip` segment."
> Support: "One customer (not VIP) says the price 'just changed' mid-session without adding a coupon."

## What's known

- `PersonalizedStorefrontCatalog.readForStorefront` (`apps/api/src/personalized-storefront.ts`, added in
  PR *"feat(api): fold customer-targeted pricing into storefront product read"*) applies any matching
  `customer_in` `PriceRule` (see `apps/api/src/discounts.ts`) on top of the catalog's base price before
  returning the product card, and caches the result.
- The wholesale VIP discount rule (`customer_in: ["cust_vip_88"]`, 20% off) is real and intended —
  `cust_vip_88` is supposed to see $32.00. No other customer should.
- Order timestamps show the first non-VIP $32.00 order landed **within the cache TTL window (300s)** of
  `cust_vip_88`'s own product-page visit at 09:13:52 UTC.
- Two customers hitting the identical URL (`/products/wholesale-tote`) within that window got different
  prices depending only on *when* they loaded the page relative to `cust_vip_88`'s visit, not on who they
  were.
- The discount rule engine itself (`evaluateDiscount`, `matchesDiscountCondition`) is unit-tested and
  correct in isolation — `discounts.test.ts` passes.

## Your task

1. Explain why two different customers can see two different prices for the same product URL depending on
   request order, given that the discount logic itself is correct.
2. Find exactly which value is missing from the cache key, and why the type system / tests didn't catch it.
3. Propose a fix. Consider: should personalized reads even share a cache with anonymous reads, or does
   this need a different caching strategy entirely (e.g. cache the base price only, apply personalization
   uncached)?
4. Write a regression test.

No hints below this line. Sealed reference: `training/_answers/incidents/002-personalized-price-shared-cache-key.md`.
