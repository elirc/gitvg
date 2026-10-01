import "server-only";
import { Prisma } from "@prisma/client";
import type { SortKey } from "@/lib/catalog-params";
import { prisma } from "@/server/data/client";

// 🔍 [Reviewer] The data layer — repositories — is the *only* place the app talks to Prisma.
// The ESLint boundaries rule (ADR-0001) is what makes "only" true: a service, a page, or a
// component that reaches past this layer for `@prisma/client` fails `pnpm lint`. Why bother?
// Because it keeps the database an implementation detail: swap Prisma, add a read replica, or
// cache a query, and the blast radius stops at `server/data`.
//
// A repository returns rows shaped by the query (Prisma types). It does NOT map to a
// view-model — that is the service's job (ADR-0003). Its only concern is "get the right rows,
// efficiently."

/** Optional filters for a catalog listing. `categorySlug` scopes to one category's products. */
export interface ProductListFilter {
  categorySlug?: string;
}

/**
 * Products with their variants and images, newest first. One query — variants and images are
 * joined in, NOT fetched per-product in a follow-up loop. (The sequential-await / N+1 shape is a
 * real pitfall; keeping the baseline honest here is what lets a later sprint teach it as a
 * regression, S13.)
 *
 * `categorySlug` narrows to products linked to that category via the many-to-many relation; the
 * filter is pushed into SQL (`categories: { some: ... }`), not applied in JS after the fetch.
 */
export function findProductsWithVariants(filter: ProductListFilter = {}) {
  return prisma.product.findMany({
    where: buyableProductWhere(filter),
    orderBy: { createdAt: "desc" },
    include: {
      variants: { orderBy: { priceCents: "asc" } },
      // Primary first, then by position — so the service can pick a cover image deterministically.
      images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }] },
    },
  });
}

// --- S03: product detail, paginated listing, and per-card follow-ups --------------------------

/**
 * One product by slug with everything the detail page renders: variants (cheapest first), images
 * (primary first), and its categories (for the breadcrumb). A single query — the joins are pushed
 * into SQL, not fetched per relation. `findUnique` because `slug` is `@unique`.
 */
export function getBySlug(slug: string) {
  return prisma.product.findUnique({
    where: { slug },
    include: {
      variants: { orderBy: { priceCents: "asc" } },
      images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }] },
      categories: { orderBy: { name: "asc" } },
    },
  });
}

/**
 * Translate the URL's `sort` into a Prisma `orderBy`. Price sorts ride the denormalized
 * `minPriceCents` column (a to-many aggregate can't be an `orderBy` target directly).
 *
 * ⚠️ Every sort ends with `id` as a **total-order tiebreak**. Offset pagination (`skip`/`take`)
 * is only correct if the sort is a strict total order: if two products tie on price (or created
 * in the same millisecond) and the order is otherwise undefined, the same row can appear on two
 * pages or none. The `id` tiebreak removes the tie, so page 1 and page 2 never overlap.
 */
export function orderByForSort(sort: SortKey): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price_asc":
      return [{ minPriceCents: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }, { id: "desc" }];
    case "price_desc":
      return [{ minPriceCents: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }, { id: "desc" }];
    case "newest":
    default:
      return [{ createdAt: "desc" }, { id: "desc" }];
  }
}

/** The `where` shared by the listing's page-fetch and its count, so both scope identically. */
export function buyableProductWhere(filter: ProductListFilter = {}): Prisma.ProductWhereInput {
  return {
    // Only products that have at least one variant are buyable/priced, so only they list.
    variants: { some: {} },
    ...(filter.categorySlug ? { categories: { some: { slug: filter.categorySlug } } } : {}),
  };
}

export interface PagedListArgs extends ProductListFilter {
  skip: number;
  take: number;
  sort: SortKey;
}

/** One bounded page with the price/stock variant fields and one cover image per product.
 * Prisma may issue batched relation queries; their number does not grow per card. */
export function listPaged({ skip, take, sort, categorySlug }: PagedListArgs) {
  return prisma.product.findMany({
    where: buyableProductWhere({ categorySlug }),
    orderBy: orderByForSort(sort),
    skip,
    take,
    select: {
      id: true,
      slug: true,
      name: true,
      minPriceCents: true,
      maxPriceCents: true,
      createdAt: true,
      variants: { select: { priceCents: true, stock: true }, orderBy: { priceCents: "asc" } },
      images: {
        select: { url: true, alt: true },
        orderBy: [{ isPrimary: "desc" }, { position: "asc" }, { id: "asc" }],
        take: 1,
      },
    },
  });
}

/** How many products match a listing filter — the `total` the page-number math needs. */
export function countProducts(filter: ProductListFilter = {}): Promise<number> {
  return prisma.product.count({ where: buyableProductWhere(filter) });
}

/** A single product's primary image row (primary first, then position). */
export function findPrimaryImage(productId: string) {
  return prisma.productImage.findFirst({
    where: { productId },
    orderBy: [{ isPrimary: "desc" }, { position: "asc" }],
  });
}

/** The summed stock across a product's variants — drives the card's in-stock affordance. */
export function sumVariantStock(productId: string) {
  return prisma.productVariant.aggregate({
    where: { productId },
    _sum: { stock: true },
  });
}

/**
 * A few "more products" for the detail page — newest first, excluding the product being viewed,
 * with variants + images in one query (the same single-query shape as the main list mapping).
 */
export function findRelatedProducts({ excludeSlug, take }: { excludeSlug: string; take: number }) {
  return prisma.product.findMany({
    where: { slug: { not: excludeSlug }, variants: { some: {} } },
    orderBy: { createdAt: "desc" },
    take,
    include: {
      variants: { orderBy: { priceCents: "asc" } },
      images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }] },
    },
  });
}

/** The top-N product slugs (newest first) — the set the detail page pre-renders (generateStaticParams). */
export function findTopProductSlugs(take: number): Promise<{ slug: string }[]> {
  return prisma.product.findMany({
    where: { variants: { some: {} } },
    orderBy: { createdAt: "desc" },
    take,
    select: { slug: true },
  });
}
