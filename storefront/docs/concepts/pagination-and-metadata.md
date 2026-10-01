# Pagination, Sort, and Per-Page Metadata — the URL as State

**One-pager · seeded S03 · pairs with ADR-0004**

A listing that filters, sorts, and paginates has **state**. The question that decides everything
downstream is *where that state lives*. Storefront's answer: **in the URL.**

```
/products?category=audio&sort=price_asc&page=2
          └── filter ──┘ └──── sort ───┘ └─pg┘
                    the whole view, in one shareable link
```

## Why the URL, not a client store

Put list state in `useState` or a client store and you lose three things for free that the URL gives
you: a **shareable link** (paste the URL, get the same view), a **correct back button**, and
**server-side rendering** of the filtered result (no hydration, no client fetch). The server reads
`searchParams`; the client's only job is to *change the URL*.

| Piece | Who owns it | What it does |
|---|---|---|
| `parseCatalogParams` (`lib/`) | pure fn | raw `searchParams` → `{ page, sort, category }`, **validated** |
| `buildCatalogHref` (`lib/`) | pure fn | `{ page, sort, category }` → href, **defaults omitted** |
| `SortSelect` (client) | `"use client"` | rewrites `?sort=` and pushes the URL — no state of its own |
| `Pagination` (server) | `<Link>`s | numbered pages + prev/next; zero JS |
| the page (server) | `async` RSC | reads the URL, queries, renders |

**Validate at the edge.** `searchParams` is attacker-controlled text. `?sort=🙈` or `?page=-4` must
not reach a query — `parseCatalogParams` whitelists the sort and clamps the page, the same
one-guarded-doorway instinct as the `money()` constructor.

## Pagination math (and the last-page clamp)

```ts
const total      = await countProducts(filter);          // how many match
const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
const current    = Math.min(Math.max(1, page), totalPages); // clamp: ?page=999 → last page, not a 500
const skip       = (current - 1) * PAGE_SIZE;
const rows       = await listPaged({ skip, take: PAGE_SIZE, sort, categorySlug });
```

Two rules the tests pin:

- **Clamp, don't crash.** An out-of-range `?page=` lands on the last real page. A listing that 500s
  on a hand-edited URL is a listing that 500s on a stale bookmark.
- **Order must be a total order.** Offset pagination (`skip`/`take`) over a sort with ties can show a
  row on two pages or skip one. Every sort ends with an `id` tiebreak so the order is strict — page 1
  and page 2 never overlap. (Price lives on the variant, so the price sort rides a denormalized
  `minPriceCents` column; you can't `ORDER BY` a to-many aggregate. See ADR-0004.)

## Per-page SEO: `generateMetadata`, colocated

The detail page owns its `<title>`, description, and Open Graph — as a **separate async export next to
the page**, built from the same product:

```ts
const loadProduct = cache((slug: string) => getProductDetail(slug)); // dedupe the fetch

export async function generateMetadata({ params }) {
  const product = await loadProduct((await params).slug);
  return product
    ? { title: product.name, description: ..., openGraph: { ... } }
    : { title: "Product not found" };
}
```

- **`cache()` dedupes.** The page loads the product twice — once for metadata, once to render. React
  `cache` collapses those into one DB read per request.
- **Static top-N, dynamic long tail.** `generateStaticParams` pre-renders the most-hit products; the
  rest render on demand (`dynamicParams` defaults true). The build has no DB, so the query is wrapped
  in `try/catch` → `[]` (pre-render nothing, serve on demand) rather than failing `next build`.
- **The cost of static is staleness.** A pre-rendered page freezes the price until it revalidates.
  `revalidate` caps the window; knowing you traded *freshness for speed* is the lesson. S13 tunes it.

## Try it

1. Open `/products?sort=price_desc`, page to the last page, and share the URL. Open it in a new tab —
   same view. That's what URL-as-state buys.
2. Hand-edit `?page=999`. Does it clamp to the last page, or 500? (There's a test that pins the
   answer.)
3. Count the database queries the `/products` grid fires for one page of cards. Write the number down
   — the performance sprint (S13) will ask you to compare against it.
