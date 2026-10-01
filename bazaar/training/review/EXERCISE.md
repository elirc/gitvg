# Blind Code Review — Bazaar

Budget: 60 minutes. Don't open `docs/sprints/flaw-ledger.md` or `docs/sprints/*.md` first — they're the
answer key for a *different* set of planted flaws and will bias you (see `training/README.md`).

## Scope

Review these paths as if this were a PR about to ship to production:

- `packages/cache/src/` (the whole cache library: `index.ts`, `policy.ts`, `warming.ts`, `trend-warming.ts`)
- `apps/api/src/catalog-service.ts`, `apps/api/src/catalog-publisher.ts`, `apps/api/src/storefront-security.ts`
- `apps/api/src/inventory.ts`, `apps/api/src/checkout.ts`, `apps/api/src/payments.ts`, `apps/api/src/degradation.ts`
- `apps/api/src/discounts.ts`, `apps/api/src/cart-service.ts`

## Task

List every finding you'd raise in a real review, one per line, in this format:

`[SEVERITY: blocker/major/minor] <file:line-ish> — <what's wrong> — <why it matters in production>`

Severities, ranked by what a staff engineer would escalate: correctness, security, data integrity,
concurrency, failure handling, performance, operability, tests, maintainability.

Specifically ask, for every cache-touching file:
- What is the cache keyed by, and does that key include everything that makes the cached value different
  for two different callers (store, locale, currency, **customer**)?
- What invalidates an entry, and does the invalidation path use the *same identifier* the read path used
  to tag it?
- Is there a package (`@bazaar/cache`) that's fully built and tested but never imported by an app? If code
  exists but nothing calls it, do the docs/claims about "caching is handled" hold up?

When you're done, compare against `training/_answers/review.md` using `training/review/COMPARE.md`.
