# ADR-0004: The URL is the State for Lists; Offset Pagination for the Browsable Catalog

- **Status:** Accepted
- **Date:** 2026-07-15
- **Deciders:** [Author], [Reviewer]

## Context

S02 filtered the catalog by category with the filter in the URL (`?category=`). S03 makes the
listing a real browsing surface: it **paginates** and **sorts**, and it adds a **product detail**
page with its own SEO metadata. Two questions fall out:

1. Where does list state (page, sort, filter) live — client state, or the URL?
2. What pagination model does a shopper-facing catalog use — offset (`?page=`) or a cursor/keyset?

There is also a mechanical problem: **price lives on the variant**, and a product has many. You
cannot `ORDER BY` a to-many aggregate (the min variant price) directly in Prisma, and sorting a
fetched page in memory would make offset pagination a lie (you'd be ordering an arbitrary slice).

## Decision

**1. The URL is the source of truth for list state.** `page`, `sort`, and `category` live in
`searchParams`; the server component reads them and re-queries. The only client island is
`SortSelect`, which rewrites the URL and pushes it — it holds no state of its own. `Pagination` is
a Server Component of `<Link>`s. One pure module (`lib/catalog-params.ts`) owns both directions:
`parseCatalogParams` (read + validate) and `buildCatalogHref` (write, omitting defaults).

Consequences: a sorted, filtered, paged view is a **shareable link** and **back-button-correct** for
free; nothing to hydrate or keep in sync; the server does the filtering. Client filter UI updates the
URL; the server reads it. This is the pattern S07 (full facets + search) extends.

**2. Offset pagination (`?page=`) for the browsable catalog.** Numbered pages a shopper can jump to
and share, with a `total` so the page count is known.

**3. A denormalized price window on `Product` (`minPriceCents` / `maxPriceCents`).** The *display*
price stays computed from the variants (the source of truth); these two columns exist so the listing
can order and paginate by price **in SQL, index-backed**, and so a card can show "From $X" without
joining the variants. They are maintained on write — the seed sets them now; S09's product form will.
They also front-run S07's price-range facet. **No new dependency** — two integer columns and an index.

### The debate, and its resolution (Reviewer's point logged, not dismissed)

`[Reviewer]` challenged offset directly: *"`?page=` drifts and gets slow deep in the catalog — an
`OFFSET 10000` still scans and discards 10,000 rows, and if a product is inserted while a shopper
pages, rows shift under them. Use a keyset cursor."*

`[Author]` held, with the trade-off named: cursors are correct for **infinite feeds**, but a shopper
expects **numbered pages** they can jump to ("go to page 3") and **share** — and numbered pages need a
`total` anyway, which a pure cursor doesn't give you. For a browsable catalog of this size, offset is
the honest model; "page 400" is not a use case here.

**Resolution:** keep offset for the browsable listing. **This ADR records the debt:** S13 (performance)
revisits deep-page cost, and S07's search — where "page 400 of a full-text query" really isn't a use
case — may use a **keyset/cursor** where offset would hurt. The Reviewer's point is on the record as a
scheduled follow-up, not a rejected idea. (Ordering is also made a strict **total order** — every sort
ends with an `id` tiebreak — because offset pagination over a non-total order can show a row on two
pages or skip one. That correctness fix is not optional.)

## Consequences

- **Easier:** list state is deep-linkable and testable as pure functions; the server owns filtering;
  the price sort is a fast indexed `ORDER BY`. The detail page colocates its SEO with `generateMetadata`
  and dedupes the product fetch with the page via React `cache`.
- **Harder / must-not:** the denormalized price window must be **kept in sync on every write** to a
  variant's price — a stale `minPriceCents` sorts a product wrong. The seed owns it now; the admin
  write path (S09) inherits the obligation. This is the cost of denormalization, taken deliberately
  because the alternative (sorting to-many aggregates per request) is worse.
- **Guarded by:** `lib/catalog-params.test.ts` (parse/build), the service pagination-math tests
  (`server/services/catalog.test.ts`), the `SortSelect`/`Pagination` component tests, and the
  `e2e/listing.spec.ts` pagination + sort flow. One-pager: `docs/concepts/pagination-and-metadata.md`.

## Rejected alternatives

- **Client-state list (a store / `useState` for sort + page).** Loses shareable URLs, the back
  button, and server-side filtering; re-introduces hydration and sync bugs. The whole point of
  URL-as-state is that the browser's own address bar is the state container.
- **Keyset/cursor pagination for the storefront listing now.** Correct for feeds, wrong for a catalog
  a shopper jumps around and shares, and it doesn't yield a page count. Kept as the right tool for
  S07 search and logged as the S13 deep-page follow-up — the Reviewer's point, deferred not denied.
- **Sort price in memory after fetching.** Would make offset pagination incorrect (ordering a
  post-`skip` slice) or force fetching the whole catalog per request. The denormalized column is the
  honest fix.
- **`generateStaticParams` for every product (fully static catalog).** Freezes every price at build
  and needs a DB at build time. We pre-render the top-N (guarded so a no-DB build still succeeds) and
  serve the long tail on demand; `revalidate` caps staleness. Caching depth is S13.
