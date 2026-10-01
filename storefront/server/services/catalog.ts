import "server-only";
import { money, type Money } from "@/lib/money";
import type { SortKey } from "@/lib/catalog-params";
import {
  findProductsWithVariants,
  getBySlug,
  listPaged,
  countProducts,
  findPrimaryImage,
  sumVariantStock,
  findRelatedProducts,
  findTopProductSlugs,
  type ProductListFilter,
} from "@/server/data/products";
import { findCategoriesWithCounts } from "@/server/data/categories";

// ⚠️ [Author] `import 'server-only'` at the top, and it matters. A service is server code — it
// reads the database (through `server/data`) and may one day read secrets. If a Client Component
// imports this module, `server-only` makes the BUILD fail with a clear message instead of
// silently bundling server code (and its data access) into the browser. That is one of the two
// guards on the client↔server seam; the ESLint boundaries rule is the other.
//
// 📘 [Author] This is also where Prisma rows become **view-models** the UI can render (ADR-0003).
// The rule the boundary enforces: nothing Prisma-shaped crosses it. The UI never sees a `Decimal`,
// a nullable join, a `_count` object, or a column name — it sees a small, serializable DTO with a
// `Money` value, a primary image (or `null`), and the two booleans a card actually needs. Map
// once here and the S03 detail page, the S07 search results, and the S05 checkout can all reuse
// the shape. NOTE the layering rule forbids `next/*`, React, and Prisma in this file.
//
// 🔗 [Author] The "from $X" pricing computed here is the front of an arc: S03's detail page turns
// it into real variant selection, and S07 adds a price-range facet over the same variant prices.

/** A cover image, already reduced to the two fields the UI renders. */
export interface ProductImageView {
  readonly url: string;
  /** Descriptive alt text — never the filename. Rendered verbatim by `next/image`. */
  readonly alt: string;
}

/** The shape a product list renders from. Serializable; no Prisma leakage. */
export interface ProductListItem {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  /** Lowest variant price — the "from $X" a product with a price range shows. */
  readonly price: Money;
  /**
   * True when variants disagree on price, so the card should read "From $X" rather than a flat
   * price. A multi-variant product whose variants all cost the same is NOT a range.
   */
  readonly priceVaries: boolean;
  /** True if any variant has stock; drives the (disabled, S04) add-to-cart affordance. */
  readonly inStock: boolean;
  /** The primary image, or `null` — the card renders a graceful placeholder when null. */
  readonly image: ProductImageView | null;
}

/** A category as the nav renders it. `_count` is gone; `productCount` is a plain number. */
export interface CategoryView {
  readonly slug: string;
  readonly name: string;
  readonly productCount: number;
}

/** A product row with its variants + images joined — the shape both list mappings map from. */
type ProductWithVariantsRow = Awaited<ReturnType<typeof findProductsWithVariants>>[number];

/** The one place a joined product row becomes a `ProductListItem` (used by list + related). */
function mapListItem(p: ProductWithVariantsRow): ProductListItem {
  // Variants come back sorted by priceCents asc, so the first is the cheapest.
  const cheapest = p.variants[0]!;
  // Distinct prices > 1 ⇒ a real range ⇒ show "From $X". Same-price variants show a flat price.
  const priceVaries = new Set(p.variants.map((v) => v.priceCents)).size > 1;
  // Pick the primary explicitly rather than trusting order — the query sorts primary-first,
  // but a product may have no primary flagged, or no images at all.
  const primary = p.images.find((img) => img.isPrimary) ?? p.images[0] ?? null;

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    // WHY: money crosses the boundary as a `Money` value, built once from the DB's integer
    // cents. The UI formats it with `formatMoney`; it never does math on it.
    price: money(cheapest.priceCents, cheapest.currency as Money["currency"]),
    priceVaries,
    inStock: p.variants.some((v) => v.stock > 0),
    image: primary ? { url: primary.url, alt: primary.alt } : null,
  };
}

export async function listProducts(filter: ProductListFilter = {}): Promise<ProductListItem[]> {
  const products = await findProductsWithVariants(filter);
  return products.filter((p) => p.variants.length > 0).map(mapListItem);
}

export async function listCategories(): Promise<CategoryView[]> {
  const categories = await findCategoriesWithCounts();
  // The only mapping that matters here: `_count.products` (a Prisma shape) becomes a flat
  // `productCount`. The nav never learns how the number was computed.
  return categories.map((c) => ({
    slug: c.slug,
    name: c.name,
    productCount: c._count.products,
  }));
}

// --- S03: paginated + sorted catalog ----------------------------------------------------------

// 📘 [Author] Storefront is a single-store-currency shop (SPEC §12), so the listing's "from"
// price is built in the store currency. (Per-variant currency still travels on the detail view-
// model, which reads the real variant rows.)
const STORE_CURRENCY: Money["currency"] = "USD";

/** How many products a listing page shows. 24 seeded products → 2 pages, enough to exercise
 *  prev/next and page numbers without a synthetic catalog. */
export const PAGE_SIZE = 12;

/** A catalog item is already complete for the card; the UI performs no follow-up reads. */
export type ProductListCore = ProductListItem;

/** One page of the catalog: the items plus the numbers the pager needs. `page` is the CLAMPED
 *  current page — an out-of-range `?page=` lands on the last page, it never 500s. */
export interface CatalogPage {
  readonly items: ProductListCore[];
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface ListCatalogArgs {
  page: number;
  sort: SortKey;
  category?: string;
}

/**
 * The listing's data: count the matches, turn the requested page into a clamped `skip`/`take`, and
 * fetch that page ordered by `sort`. The count comes first because the page-number math (and the
 * last-page clamp) needs the total before it can decide which slice to read.
 */
export async function listCatalog({ page, sort, category }: ListCatalogArgs): Promise<CatalogPage> {
  const filter: ProductListFilter = category ? { categorySlug: category } : {};

  const total = await countProducts(filter);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // Clamp into [1, totalPages]: `?page=0` and `?page=999` both resolve to a real page.
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), totalPages);
  const skip = (current - 1) * PAGE_SIZE;

  const rows = await listPaged({ skip, take: PAGE_SIZE, sort, categorySlug: category });

  const items: ProductListCore[] = rows.filter((r) => r.variants.length > 0).map((r) => {
    // Actual variants own the display price, even when the sort window is absent or stale.
    const prices = r.variants.map((variant) => variant.priceCents);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const image = r.images[0];
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      price: money(min, STORE_CURRENCY),
      priceVaries: max !== min,
      inStock: r.variants.some((variant) => variant.stock > 0),
      image: image ? { url: image.url, alt: image.alt } : null,
    };
  });

  return { items, page: current, pageSize: PAGE_SIZE, total, totalPages };
}

/** A single card's primary image (or `null`), resolved to the two fields the UI renders. */
export async function getCardImage(productId: string): Promise<ProductImageView | null> {
  const img = await findPrimaryImage(productId);
  return img ? { url: img.url, alt: img.alt } : null;
}

/** Whether a product has any stock across its variants — drives the card's add-to-cart affordance. */
export async function getCardStock(productId: string): Promise<boolean> {
  const agg = await sumVariantStock(productId);
  return (agg._sum.stock ?? 0) > 0;
}

// --- S03: product detail view-model -----------------------------------------------------------

/** A selectable variant, as the picker renders it. `attributes` is the size/color JSON, opaque
 *  to the UI beyond display. */
export interface VariantView {
  readonly id: string;
  readonly name: string;
  readonly sku: string;
  readonly attributes: Record<string, unknown>;
  readonly price: Money;
  readonly inStock: boolean;
}

/** Everything the detail page renders — a serializable DTO, no Prisma shape (ADR-0003). */
export interface ProductDetailView {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly description: string | null;
  readonly images: ProductImageView[];
  readonly variants: VariantView[];
  /** The first category — the breadcrumb parent and the "more in…" seed. `null` if uncategorized. */
  readonly category: { readonly slug: string; readonly name: string } | null;
  /** The "from" price (cheapest variant) and whether variants disagree — for SEO + the header. */
  readonly priceFrom: Money;
  readonly priceVaries: boolean;
  readonly inStock: boolean;
  /** Placeholder until reviews land (S08); the detail page shows the count, or "no reviews yet". */
  readonly reviewCount: number;
}

/**
 * The detail view-model for a slug, or `null` when there's no such product (the page turns that
 * into a 404). One repository call (`getBySlug`) with variants, images, and categories joined —
 * the whole page renders from a single query.
 */
/** JSON objects become owned DTO values; scalar and array attributes are not records. */
function cloneAttributes(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return {};
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return {};
  return structuredClone(value) as Record<string, unknown>;
}

export async function getProductDetail(slug: string): Promise<ProductDetailView | null> {
  const p = await getBySlug(slug);
  if (!p || p.variants.length === 0) return null;

  const cheapest = p.variants[0]!; // sorted priceCents asc
  const priceVaries = new Set(p.variants.map((v) => v.priceCents)).size > 1;
  const firstCategory = p.categories[0];

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    images: p.images.map((img) => ({ url: img.url, alt: img.alt })),
    variants: p.variants.map((v) => ({
      id: v.id,
      name: v.name,
      sku: v.sku,
      // `attributes` is Prisma `Json`; the DTO narrows it to a plain record for the picker.
      attributes: cloneAttributes(v.attributes),
      price: money(v.priceCents, v.currency as Money["currency"]),
      inStock: v.stock > 0,
    })),
    category: firstCategory ? { slug: firstCategory.slug, name: firstCategory.name } : null,
    priceFrom: money(cheapest.priceCents, cheapest.currency as Money["currency"]),
    priceVaries,
    inStock: p.variants.some((v) => v.stock > 0),
    reviewCount: 0, // reviews are S08; the shape is here so the page doesn't change when they land.
  };
}

/** A few "more products" for the detail page, excluding the one being viewed. Reuses the list
 *  mapping, so a related card is identical to a listing card. */
export async function listRelated({
  excludeSlug,
  take = 4,
}: {
  excludeSlug: string;
  take?: number;
}): Promise<ProductListItem[]> {
  const rows = await findRelatedProducts({ excludeSlug, take });
  return rows.filter((p) => p.variants.length > 0).map(mapListItem);
}

/** The slugs the detail route pre-renders at build (generateStaticParams). */
export async function listTopProductSlugs(limit: number): Promise<string[]> {
  const rows = await findTopProductSlugs(limit);
  return rows.map((r) => r.slug);
}
