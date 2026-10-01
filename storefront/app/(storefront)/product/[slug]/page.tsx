import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { getProductDetail, listRelated, listTopProductSlugs } from "@/server/services/catalog";
import { formatMoney } from "@/lib/money";
import { ProductGallery } from "@/components/storefront/product-gallery";
import { VariantPicker, type VariantOption } from "@/components/storefront/variant-picker";
import { ProductGrid } from "@/components/storefront/product-grid";

// 📘 [Author] `cache()` from React memoizes a function for the lifetime of ONE server request. The
// detail page loads the product twice — once in `generateMetadata` (to build the <title>/OG) and
// once in the component (to render it). Wrapping the service call in `cache` means those two calls
// share a single database read instead of firing two. This is the RSC-idiomatic way to colocate
// per-page SEO with the page without paying for the fetch twice.
const loadProduct = cache((slug: string) => getProductDetail(slug));

// 📘 [Author] `generateStaticParams` names the pages Next pre-renders at build. We pre-render the
// top-N products (the ones most likely to be hit) and let the long tail render on demand
// (`dynamicParams` defaults to true). The `try/catch` matters: `next build` runs with NO database
// (locally and in CI), so the query throws — we swallow it and return [], which means "pre-render
// nothing, serve everything on demand." The build never needs Postgres.
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  try {
    const slugs = await listTopProductSlugs(24);
    return slugs.map((slug) => ({ slug }));
  } catch {
    return [];
  }
}

// ⚠️ [Author] The cost of "static", spelled out — because prerendering is never free:
//   1. FRESHNESS. A prerendered page freezes the price until it's regenerated. (`revalidate` would
//      cap that; caching depth is a deliberate S13 topic, so we don't turn it on here.)
//   2. THE 404. Once a route is prerendered, an unknown slug's `notFound()` is served as the
//      not-found *page* with a 200 — a "soft 404", not the hard 404 a dynamically-rendered page
//      returns. Making it a hard 404 while keeping prerender is an SEO refinement for S14.
// Note the honest build behavior: `next build` runs with no DB, so `generateStaticParams` returns
// [] → nothing is prerendered → every product renders dynamically at runtime with a live price.
// The static path only engages when a build has a database. That is the trade-off, named — the
// point of this sprint is knowing WHAT you traded, not pretending static is free.

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) return { title: "Product not found" };

  const description =
    product.description ?? `${product.name} — available now at Storefront.`;
  const cover = product.images[0];

  return {
    title: product.name,
    description,
    // Open Graph so a shared link unfurls with the product's name, blurb, and cover image.
    openGraph: {
      title: product.name,
      description,
      type: "website",
      images: cover ? [{ url: cover.url, alt: cover.alt }] : [],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) notFound();

  const related = await listRelated({ excludeSlug: slug, take: 4 });

  const variantOptions: VariantOption[] = product.variants.map((v) => ({
    id: v.id,
    name: v.name,
    price: v.price,
    inStock: v.inStock,
    attributes: v.attributes,
  }));

  return (
    <div className="space-y-12">
      {/* Breadcrumb — the category (from the product's own view-model) back to the listing. */}
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/products" className="hover:text-foreground">
              Products
            </Link>
          </li>
          {product.category && (
            <li className="flex items-center gap-1">
              <ChevronRight className="size-4" aria-hidden="true" />
              <Link
                href={`/products?category=${product.category.slug}`}
                className="hover:text-foreground"
              >
                {product.category.name}
              </Link>
            </li>
          )}
          <li className="flex items-center gap-1">
            <ChevronRight className="size-4" aria-hidden="true" />
            <span aria-current="page" className="text-foreground">
              {product.name}
            </span>
          </li>
        </ol>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <ProductGallery images={product.images} name={product.name} />

        <div className="space-y-6">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">{product.name}</h1>
            <p className="text-sm text-muted-foreground">
              {product.reviewCount > 0
                ? `${product.reviewCount} reviews`
                : "No reviews yet"}
            </p>
          </div>

          {/* 🔍 [Reviewer] The picker is the client island; the page around it stays a Server
              Component. Selecting a variant updates the price and the add-to-cart target inside
              this one leaf — the gallery, breadcrumb, description, and related grid ship as HTML. */}
          <VariantPicker variants={variantOptions} />

          {product.description && (
            <div className="prose prose-sm max-w-none border-t pt-6 text-muted-foreground">
              <p>{product.description}</p>
            </div>
          )}

          {product.priceVaries && (
            <p className="text-xs text-muted-foreground">
              Prices vary by variant — from {formatMoney(product.priceFrom)}.
            </p>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-medium">More products</h2>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}
