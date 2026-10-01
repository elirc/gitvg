import type { Metadata } from "next";
import Link from "next/link";
import {
  listCategories,
  listCatalog,
} from "@/server/services/catalog";
import { parseCatalogParams } from "@/lib/catalog-params";
import { CategoryNav } from "@/components/storefront/category-nav";
import { SortSelect } from "@/components/storefront/sort-select";
import { ProductGrid } from "@/components/storefront/product-grid";
import { Pagination } from "@/components/storefront/pagination";
import { EmptyState } from "@/components/storefront/empty-state";

export const metadata: Metadata = {
  title: "Products",
  description: "Browse the Storefront catalog.",
};

// WHY: render per request, reading the live catalog from Postgres. This also keeps the DB out of
// `next build` — the build (locally and in CI) has no database, and a statically-prerendered page
// would try to query one. Caching / incremental revalidation is a deliberate S13 topic; the read
// path stays honestly dynamic.
export const dynamic = "force-dynamic";

// 📘 [Author] The listing, now paginated and sortable. It reads its entire state from the URL:
// `?page=`, `?sort=`, `?category=`. In Next 15 `searchParams` is a Promise — `await` it, then
// `parseCatalogParams` normalizes the raw values (whitelist the sort, clamp the page) before they
// touch a query. The URL is the source of truth, so a sorted, filtered, paged view is a link you
// can share and a back button that works.
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; sort?: string; category?: string }>;
}) {
  const { page, sort, category } = parseCatalogParams(await searchParams);

  // 🔍 [Reviewer] Nice: the page reads top-to-bottom like a data script, and the list state is
  // read from the URL through a single validated helper — `parseCatalogParams` whitelists the sort
  // and clamps the page, so a hand-edited `?sort=🙈&page=-3` can't reach the query. Deep-linkable
  // and safe. This is the URL-as-state pattern done right.
  const categories = await listCategories();
  // `listCatalog` clamps an out-of-range page to the real last page and returns it as `currentPage`.
  const { items, total, totalPages, page: currentPage } = await listCatalog({ page, sort, category });

  // The service returns complete card DTOs from a bounded page query.
  const products = items;

  const activeCategory = category ? categories.find((c) => c.slug === category) : undefined;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {activeCategory ? activeCategory.name : "Products"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {total} {total === 1 ? "product" : "products"}
            {activeCategory ? ` in ${activeCategory.name}` : ""}
          </p>
        </div>
        {/* Sort only appears when there's more than one thing to order. */}
        {total > 1 && <SortSelect value={sort} />}
      </div>

      <CategoryNav categories={categories} activeSlug={category} />

      {/* 🔍 [Reviewer] Empty is a first-class state, and it is NOT an error. This branch means
          "valid request, zero results" — a real category with nothing in it, or a fresh database.
          It reads calmly and offers a way back to everything. Something *breaking* is a different
          component with different copy: `error.tsx`, with a retry. Don't let one try to be both. */}
      {products.length === 0 ? (
        <EmptyState title={activeCategory ? `No products in ${activeCategory.name}` : "No products yet"}>
          {activeCategory ? (
            <>
              Try{" "}
              <Link href="/products" className="underline underline-offset-4">
                browsing all products
              </Link>
              .
            </>
          ) : (
            "Seed the catalog with `pnpm db:seed`, then refresh."
          )}
        </EmptyState>
      ) : (
        <>
          <ProductGrid products={products} />
          <Pagination page={currentPage} totalPages={totalPages} sort={sort} category={category} />
        </>
      )}
    </section>
  );
}
