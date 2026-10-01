# Sealed reference review — Bazaar

Ranked by production severity. "AI-smell" tags flag patterns typical of LLM-generated code that reviewers
should learn to pattern-match on.

1. **[BLOCKER-adjacent / maintainability] `@bazaar/cache` is fully built and unit-tested but had zero call
   sites in `apps/` before this batch's incident PRs.** `ReadThroughCache`, `TaggedCache`, `SingleFlight`,
   `StaleWhileRevalidateCache`, `HotSetWarmer`, `TrendWarmer` all exist with real tests
   (`packages/cache/src/index.test.ts`, `trend-warming.test.ts`) but `apps/api/package.json` didn't even
   list `@bazaar/cache` as a dependency until incidents 001/002 added it. **AI-smell:** a library that
   "looks done" because it's tested in isolation, while the actual production wiring — the part that would
   catch key/tag mismatches — doesn't exist. Anyone reading `docs/sprints/sprint-06.md` and assuming
   "caching is handled" would be wrong; nothing calls it.

2. **[MAJOR / data integrity] `CatalogPublisher.productPublished(productId, handle, collectionIds)` takes
   the product's *current* collection membership as a caller-supplied list, with no way to invalidate the
   collection a product was just *removed* from.** (`apps/api/src/catalog-publisher.ts`.) If a merchant
   edits a smart-collection-eligible product so it no longer matches a rule (e.g. changes price out of a
   `price_between` band — see `apps/api/src/catalog/collections.ts`), and the caller only passes the
   product's new collections, the old collection's cached listing keeps showing the product forever. This
   is a real gap in the invalidation *contract*, independent of the ledgered "no tag tracking" flaw (#1 in
   `docs/sprints/flaw-ledger.md`, already harvested S06) — tag tracking exists, but the caller can still
   hand it an incomplete tag set.

3. **[MAJOR / tests] No test exercises `TaggedCache` and `CatalogPublisher` wired together.** Every cache
   test in `packages/cache/src/index.test.ts` uses a hand-rolled `InMemoryTagIndex` and invalidates with
   the exact tag it wrote with. Every `CatalogPublisher` test (if any existed) would only check that
   `invalidateTags` is called with the right arguments, not that a *downstream cache* actually clears. The
   seam where a real stale-cache bug lives — read-side tag vs write-side tag agreeing on the same
   identifier — has no test at all. This is exactly the seam incidents 001 and 002 sit in.

4. **[MAJOR / operability] `StaleWhileRevalidateCache.read`'s background refresh swallows all errors
   silently.** (`packages/cache/src/index.ts`: `void this.singleFlight.run(key, refresh).catch(() =>
   undefined)`.) If the origin load starts failing (bad deploy, DB outage), the cache keeps serving the
   last-known-good stale value past `staleUntil` with zero error count, log line, or metric — an operator
   has no signal that revalidation is broken versus just slow.

5. **[MINOR / security, note as strength+risk] `safeStorefrontCacheKey` correctly allowlists
   locale/currency and explicitly comments "No arbitrary headers, cookies, host values, or forwarded IPs
   may enter this key"** (`apps/api/src/storefront-security.ts`) — good practice. But its signature takes
   an arbitrary input object and only reads the 4 fields it knows about; it silently *ignores* any extra
   field (e.g. `customerId`) rather than rejecting it. A caller who adds personalization and forgets to
   route it through a separate key gets no compile-time or runtime signal. (This is the exact shape of
   incident 002 — the helper's permissiveness is what makes the bug easy to introduce.)

6. **[MINOR / resilience] `CheckoutDegradationService.beforeCharge` has no half-open/recovery probe.**
   (`apps/api/src/degradation.ts`.) Once `health.available()` returns false, every request pays the full
   `pending.enqueue` path; there's no periodic probe to detect the provider recovering, so a flapping
   payment provider means either all traffic charges or all traffic queues, never a graceful ramp back.

7. **[MINOR / correctness] `PaymentWebhookHandler.handle` does `JSON.parse(body) as {...}` with no runtime
   schema check** (`apps/api/src/payments.ts`). A malformed webhook body throws an unhandled `SyntaxError`
   instead of a typed 4xx the caller can distinguish from "invalid signature."

8. **[MINOR / performance] `applyDiscounts`'s combinability check does `rules.find(...)` inside the reduce
   loop** (`apps/api/src/discounts.ts`) — O(n²) over applied rules. Fine at today's scale (small, in-memory
   rule arrays), but it's the query-in-a-loop pattern that turns into a real N+1 the day `rules` comes from
   a DB call per rule instead of an array already in memory. Worth a comment noting the assumption.

9. **[MINOR / operability] `cachePolicy.admin`'s comment ("measuring showed no useful shared hit rate")
   cites a measurement that doesn't exist anywhere in the repo** (`packages/cache/src/policy.ts`) — no
   dashboard, no metrics module, no doc under `docs/performance/` backs the claim. **AI-smell:** confident
   narrative comment with no evidence trail. Not wrong, just unverifiable — flag it so a reviewer learns to
   ask "where's the measurement?" rather than take the comment's word for it.

10. **[MINOR / tests] `packages/cache/src/warming.ts` (`HotSetWarmer`) and `trend-warming.ts`
    (`TrendWarmer`) are exercised only by their own unit tests — same "built, tested, never wired" pattern
    as #1, on a smaller scale.**

11. **[MINOR / maintainability] `apps/admin/src/catalog-admin.ts`'s `productRows` hardcodes `currency:
    "USD"` in the `Intl.NumberFormat` call** while `apps/storefront` elsewhere supports a currency
    allowlist (`storefront-security.ts`'s `CURRENCIES` set includes GBP/EUR) — the admin price formatter
    would mislabel a non-USD store's prices. Small, but a real display-correctness bug if multi-currency
    (sprint 14) reaches the admin app.

12. **[INFO / strength] `NaiveInventoryService` vs `AtomicInventoryService`** (`apps/api/src/inventory.ts`)
    is a deliberate, well-labeled teaching pair — already covered by ledger flaw #4 (harvested S07). Not a
    new finding; noted so a reviewer doesn't double-report it.

13. **[INFO / strength] `PaymentWebhookHandler`** correctly does timestamp-window + `timingSafeEqual`
    signature check + idempotent `claim()` before mutating order state — solid webhook hygiene, good
    reference example.

14. **[INFO / strength] `ReservationService.hold`** compensates (`inventory.release`) if reservation
    persistence throws after the stock claim succeeds, with a comment explaining the two normally share a
    transaction — correct saga-style compensation for a port that can't guarantee atomicity.

**Overall:** this is a well-hardened course repo (15 sprints of deliberate flaw-plant-and-harvest per
`docs/sprints/flaw-ledger.md`). The genuinely new material here is the caching *wiring* gap (#1–#3): a
complete, tested cache library that nothing in the app actually calls, which is precisely the seam where
incidents 001 and 002 were planted.
