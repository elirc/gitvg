import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  listProducts,
  listCategories,
  listCatalog,
  getCardImage,
  getCardStock,
  getProductDetail,
  listRelated,
  PAGE_SIZE,
} from "@/server/services/catalog";
import {
  findProductsWithVariants,
  getBySlug,
  listPaged,
  countProducts,
  findPrimaryImage,
  sumVariantStock,
  findRelatedProducts,
} from "@/server/data/products";
import { findCategoriesWithCounts } from "@/server/data/categories";

// 🔍 [Reviewer] These tests never touch a database. The repositories are the service's "port"
// to Postgres; we mock them and feed hand-built rows, then assert the *mapping* and the *math* —
// the exact contract ADR-0003 says the service owns: cents → Money, "from" pricing, primary-image
// pick, the missing-image fallback, flattening `_count`, and (S03) the page/skip/take/clamp
// arithmetic and the detail view-model. Pure, fast, on-save.
vi.mock("@/server/data/products", () => ({
  findProductsWithVariants: vi.fn(),
  getBySlug: vi.fn(),
  listPaged: vi.fn(),
  countProducts: vi.fn(),
  findPrimaryImage: vi.fn(),
  sumVariantStock: vi.fn(),
  findRelatedProducts: vi.fn(),
  findTopProductSlugs: vi.fn(),
}));
vi.mock("@/server/data/categories", () => ({ findCategoriesWithCounts: vi.fn() }));

type ProductRows = Awaited<ReturnType<typeof findProductsWithVariants>>;
type CategoryRows = Awaited<ReturnType<typeof findCategoriesWithCounts>>;
type PagedRows = Awaited<ReturnType<typeof listPaged>>;
type DetailRow = Awaited<ReturnType<typeof getBySlug>>;

// Minimal row builders. We only populate the fields the service reads; the casts keep the test
// terse without re-declaring every Prisma column (createdAt/updatedAt/description/…).
function variant(priceCents: number, stock = 10) {
  return { priceCents, currency: "USD", stock };
}
function image(url: string, alt: string, isPrimary: boolean, position: number) {
  return { url, alt, isPrimary, position };
}
function product(over: {
  id?: string;
  slug?: string;
  name?: string;
  variants: ReturnType<typeof variant>[];
  images?: ReturnType<typeof image>[];
}) {
  return {
    id: over.id ?? "p1",
    slug: over.slug ?? "a-product",
    name: over.name ?? "A Product",
    variants: over.variants,
    images: over.images ?? [],
  };
}
function mockProducts(rows: ReturnType<typeof product>[]) {
  vi.mocked(findProductsWithVariants).mockResolvedValue(rows as unknown as ProductRows);
}

beforeEach(() => vi.clearAllMocks());

describe("listProducts — price mapping", () => {
  it("shows a flat price (priceVaries=false) when every variant costs the same", async () => {
    mockProducts([product({ variants: [variant(5900), variant(5900)] })]);
    const [item] = await listProducts();
    expect(item!.price.amountCents).toBe(5900);
    expect(item!.priceVaries).toBe(false);
  });

  it('shows the cheapest as the "from" price (priceVaries=true) for a real range', async () => {
    // Repository returns variants sorted priceCents asc; the cheapest is first.
    mockProducts([product({ variants: [variant(1200), variant(3900)] })]);
    const [item] = await listProducts();
    expect(item!.price.amountCents).toBe(1200);
    expect(item!.priceVaries).toBe(true);
  });

  it("carries the variant currency into the Money value", async () => {
    mockProducts([product({ variants: [variant(1000)] })]);
    const [item] = await listProducts();
    expect(item!.price.currency).toBe("USD");
  });
});

describe("listProducts — images", () => {
  it("returns null image when the product has no images (graceful fallback)", async () => {
    mockProducts([product({ variants: [variant(1000)], images: [] })]);
    const [item] = await listProducts();
    expect(item!.image).toBeNull();
  });

  it("picks the flagged primary image, not merely the first row", async () => {
    mockProducts([
      product({
        variants: [variant(1000)],
        images: [
          image("/images/products/placeholder-02.png", "Second", false, 1),
          image("/images/products/placeholder-01.png", "Cover", true, 0),
        ],
      }),
    ]);
    const [item] = await listProducts();
    expect(item!.image).toEqual({ url: "/images/products/placeholder-01.png", alt: "Cover" });
  });

  it("falls back to the first image when none is flagged primary", async () => {
    mockProducts([
      product({
        variants: [variant(1000)],
        images: [image("/images/products/placeholder-05.png", "Only", false, 0)],
      }),
    ]);
    const [item] = await listProducts();
    expect(item!.image!.alt).toBe("Only");
  });
});

describe("listProducts — stock and filtering", () => {
  it("marks inStock true when any variant has stock, false when all are zero", async () => {
    mockProducts([
      product({ id: "in", variants: [variant(1000, 0), variant(1000, 3)] }),
      product({ id: "out", variants: [variant(1000, 0)] }),
    ]);
    const [a, b] = await listProducts();
    expect(a!.inStock).toBe(true);
    expect(b!.inStock).toBe(false);
  });

  it("drops products with zero variants (nothing buyable, no price to show)", async () => {
    mockProducts([product({ id: "empty", variants: [] })]);
    expect(await listProducts()).toEqual([]);
  });

  it("passes the category filter straight through to the repository", async () => {
    mockProducts([]);
    await listProducts({ categorySlug: "audio" });
    expect(findProductsWithVariants).toHaveBeenCalledWith({ categorySlug: "audio" });
  });
});

describe("listCategories", () => {
  it("flattens Prisma's _count into a plain productCount (no _count leaks past the service)", async () => {
    vi.mocked(findCategoriesWithCounts).mockResolvedValue([
      { slug: "audio", name: "Audio", _count: { products: 4 } },
      { slug: "bags", name: "Bags", _count: { products: 3 } },
    ] as unknown as CategoryRows);

    const cats = await listCategories();
    expect(cats).toEqual([
      { slug: "audio", name: "Audio", productCount: 4 },
      { slug: "bags", name: "Bags", productCount: 3 },
    ]);
    expect(cats[0]).not.toHaveProperty("_count");
  });
});

// --- S03 --------------------------------------------------------------------------------------

// A lean paged row (product scalars + the denormalized price window), as `listPaged` returns.
function pagedRow(over: {
  id?: string;
  slug?: string;
  name?: string;
  min?: number;
  max?: number;
  variants?: ReturnType<typeof variant>[];
  images?: { url: string; alt: string }[];
}) {
  return {
    id: over.id ?? "p1",
    slug: over.slug ?? "a-product",
    name: over.name ?? "A Product",
    minPriceCents: over.min ?? 1999,
    maxPriceCents: over.max ?? over.min ?? 1999,
    createdAt: new Date("2026-01-01"),
    variants: over.variants ?? [variant(over.min ?? 1999), variant(over.max ?? over.min ?? 1999)],
    images: over.images ?? [],
  };
}
function mockPaged(rows: ReturnType<typeof pagedRow>[], total: number) {
  vi.mocked(countProducts).mockResolvedValue(total);
  vi.mocked(listPaged).mockResolvedValue(rows as unknown as PagedRows);
}

describe("listCatalog — pagination math", () => {
  it("turns page 1 into skip 0 / take PAGE_SIZE and reports the page count", async () => {
    mockPaged([pagedRow({})], 30);
    const result = await listCatalog({ page: 1, sort: "newest" });

    expect(countProducts).toHaveBeenCalledWith({});
    expect(listPaged).toHaveBeenCalledWith({
      skip: 0,
      take: PAGE_SIZE,
      sort: "newest",
      categorySlug: undefined,
    });
    expect(result.page).toBe(1);
    expect(result.total).toBe(30);
    expect(result.totalPages).toBe(Math.ceil(30 / PAGE_SIZE));
  });

  it("computes skip from the page number (page 3 → skip 2*PAGE_SIZE)", async () => {
    mockPaged([pagedRow({})], 100);
    await listCatalog({ page: 3, sort: "newest" });
    expect(listPaged).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 2 * PAGE_SIZE, take: PAGE_SIZE }),
    );
  });

  it("clamps a too-large page to the last page instead of 500-ing", async () => {
    // 20 products → 2 pages at PAGE_SIZE 12. Asking for page 99 lands on page 2.
    mockPaged([pagedRow({})], 20);
    const result = await listCatalog({ page: 99, sort: "newest" });
    expect(result.page).toBe(2);
    expect(result.totalPages).toBe(2);
    expect(listPaged).toHaveBeenCalledWith(expect.objectContaining({ skip: PAGE_SIZE }));
  });

  it("clamps a zero/negative page to 1", async () => {
    mockPaged([pagedRow({})], 20);
    const result = await listCatalog({ page: 0, sort: "newest" });
    expect(result.page).toBe(1);
    expect(listPaged).toHaveBeenCalledWith(expect.objectContaining({ skip: 0 }));
  });

  it("reports at least one page even when the catalog is empty", async () => {
    mockPaged([], 0);
    const result = await listCatalog({ page: 1, sort: "newest" });
    expect(result.totalPages).toBe(1);
    expect(result.items).toEqual([]);
  });

  it("passes the sort and category filter straight through to the repository", async () => {
    mockPaged([pagedRow({})], 5);
    await listCatalog({ page: 1, sort: "price_desc", category: "audio" });
    expect(countProducts).toHaveBeenCalledWith({ categorySlug: "audio" });
    expect(listPaged).toHaveBeenCalledWith(
      expect.objectContaining({ sort: "price_desc", categorySlug: "audio" }),
    );
  });
});

describe("listCatalog — core item mapping", () => {
  it("builds a Money 'from' price and priceVaries from current variant prices", async () => {
    mockPaged([pagedRow({ min: 1200, max: 3900 }), pagedRow({ id: "p2", min: 5900, max: 5900 })], 2);
    const { items } = await listCatalog({ page: 1, sort: "newest" });

    expect(items[0]!.price.amountCents).toBe(1200);
    expect(items[0]!.price.currency).toBe("USD");
    expect(items[0]!.priceVaries).toBe(true);
    expect(items[1]!.priceVaries).toBe(false);
  });
});

describe("per-card follow-ups", () => {
  it("getCardImage maps a primary image row to { url, alt }", async () => {
    vi.mocked(findPrimaryImage).mockResolvedValue({
      url: "/images/products/placeholder-01.png",
      alt: "Cover",
    } as unknown as Awaited<ReturnType<typeof findPrimaryImage>>);
    expect(await getCardImage("p1")).toEqual({
      url: "/images/products/placeholder-01.png",
      alt: "Cover",
    });
  });

  it("getCardImage returns null when the product has no image", async () => {
    vi.mocked(findPrimaryImage).mockResolvedValue(null);
    expect(await getCardImage("p1")).toBeNull();
  });

  it("getCardStock is true when summed variant stock is positive, false at zero", async () => {
    vi.mocked(sumVariantStock).mockResolvedValue({
      _sum: { stock: 5 },
    } as unknown as Awaited<ReturnType<typeof sumVariantStock>>);
    expect(await getCardStock("p1")).toBe(true);

    vi.mocked(sumVariantStock).mockResolvedValue({
      _sum: { stock: 0 },
    } as unknown as Awaited<ReturnType<typeof sumVariantStock>>);
    expect(await getCardStock("p1")).toBe(false);

    vi.mocked(sumVariantStock).mockResolvedValue({
      _sum: { stock: null },
    } as unknown as Awaited<ReturnType<typeof sumVariantStock>>);
    expect(await getCardStock("p1")).toBe(false);
  });
});

// A full product row as `getBySlug` returns it (variants price-asc, images primary-first, cats).
function detailRow(over: Partial<{ variants: unknown[]; images: unknown[]; categories: unknown[] }> = {}) {
  return {
    id: "p1",
    slug: "aurora-desk-lamp",
    name: "Aurora Desk Lamp",
    description: "A warm, dimmable LED desk lamp.",
    variants: over.variants ?? [
      { id: "v1", name: "Graphite", sku: "SKU-G", attributes: { color: "Graphite" }, priceCents: 5900, currency: "USD", stock: 10 },
      { id: "v2", name: "Ivory", sku: "SKU-I", attributes: { color: "Ivory" }, priceCents: 6900, currency: "USD", stock: 0 },
    ],
    images: over.images ?? [
      { url: "/images/products/placeholder-01.png", alt: "Aurora Desk Lamp", isPrimary: true, position: 0 },
      { url: "/images/products/placeholder-04.png", alt: "Aurora — alternate", isPrimary: false, position: 1 },
    ],
    categories: over.categories ?? [{ slug: "lighting", name: "Lighting" }],
  };
}

describe("getProductDetail — view-model", () => {
  it("maps a full product to the detail DTO (variants, images, category, from-price)", async () => {
    vi.mocked(getBySlug).mockResolvedValue(detailRow() as unknown as DetailRow);
    const detail = await getProductDetail("aurora-desk-lamp");

    expect(detail).not.toBeNull();
    expect(detail!.name).toBe("Aurora Desk Lamp");
    expect(detail!.category).toEqual({ slug: "lighting", name: "Lighting" });
    // Cheapest variant (rows come price-asc) is the "from" price.
    expect(detail!.priceFrom.amountCents).toBe(5900);
    expect(detail!.priceVaries).toBe(true);
    expect(detail!.inStock).toBe(true);
    expect(detail!.images).toHaveLength(2);
    expect(detail!.variants[0]).toMatchObject({
      id: "v1",
      name: "Graphite",
      inStock: true,
      attributes: { color: "Graphite" },
    });
    expect(detail!.variants[0]!.price.amountCents).toBe(5900);
    // The sold-out variant carries its own stock flag.
    expect(detail!.variants[1]!.inStock).toBe(false);
    // Reviews are S08; the placeholder count is present so the page shape is stable.
    expect(detail!.reviewCount).toBe(0);
  });

  it("returns null for a missing slug", async () => {
    vi.mocked(getBySlug).mockResolvedValue(null);
    expect(await getProductDetail("nope")).toBeNull();
  });

  it("returns null for a product with no variants (nothing buyable)", async () => {
    vi.mocked(getBySlug).mockResolvedValue(detailRow({ variants: [] }) as unknown as DetailRow);
    expect(await getProductDetail("aurora-desk-lamp")).toBeNull();
  });

  it("tolerates an uncategorized product (category null)", async () => {
    vi.mocked(getBySlug).mockResolvedValue(
      detailRow({ categories: [] }) as unknown as DetailRow,
    );
    const detail = await getProductDetail("aurora-desk-lamp");
    expect(detail!.category).toBeNull();
  });
});

describe("listRelated", () => {
  it("maps related rows to ProductListItems, excluding nothing extra", async () => {
    vi.mocked(findRelatedProducts).mockResolvedValue([
      {
        id: "r1",
        slug: "lumen-floor-lamp",
        name: "Lumen Floor Lamp",
        variants: [{ priceCents: 14900, currency: "USD", stock: 5 }],
        images: [{ url: "/images/products/placeholder-02.png", alt: "Lumen", isPrimary: true, position: 0 }],
      },
    ] as unknown as Awaited<ReturnType<typeof findRelatedProducts>>);

    const related = await listRelated({ excludeSlug: "aurora-desk-lamp", take: 4 });
    expect(findRelatedProducts).toHaveBeenCalledWith({ excludeSlug: "aurora-desk-lamp", take: 4 });
    expect(related).toHaveLength(1);
    expect(related[0]!.name).toBe("Lumen Floor Lamp");
    expect(related[0]!.price.amountCents).toBe(14900);
  });
});


describe("complete catalog card boundary", () => {
  it("maps 12 cards with one page read and no per-card image or stock queries", async () => {
    const rows = Array.from({ length: 12 }, (_, i) => pagedRow({ id: `p${i}`, variants: [variant(2000, -5), variant(1000, 1)], images: i === 0 ? [{ url: "/cover.png", alt: "Cover" }] : [] }));
    rows[0]!.minPriceCents = 0;
    rows[0]!.maxPriceCents = 0;
    mockPaged(rows, 12);
    const result = await listCatalog({ page: 1, sort: "newest" });
    expect(result.items).toHaveLength(12);
    expect(listPaged).toHaveBeenCalledOnce();
    expect(countProducts).toHaveBeenCalledOnce();
    expect(findPrimaryImage).not.toHaveBeenCalled();
    expect(sumVariantStock).not.toHaveBeenCalled();
    expect(result.items[0]).toMatchObject({ price: { amountCents: 1000 }, priceVaries: true, inStock: true, image: { url: "/cover.png", alt: "Cover" } });
    expect(result.items[1]!.image).toBeNull();
    expect(result.items[0]).not.toHaveProperty("variants");
    expect(result.items[0]).not.toHaveProperty("createdAt");
  });

  it("uses actual prices for null windows and omits a vanished variantless row", async () => {
    const row = { ...pagedRow({ variants: [variant(1500, 0)] }), minPriceCents: null, maxPriceCents: null };
    vi.mocked(countProducts).mockResolvedValue(2);
    vi.mocked(listPaged).mockResolvedValue([row, pagedRow({ variants: [] })] as unknown as PagedRows);
    const { items } = await listCatalog({ page: 1, sort: "newest" });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ price: { amountCents: 1500 }, inStock: false, priceVaries: false });
  });

  it("normalizes scalar/array attributes and owns nested detail values", async () => {
    const nested = { dimensions: { labels: ["small"] } };
    const row = { ...product({ variants: [variant(1000)] }), categories: [], description: null,
      variants: [null, 3, "text", ["array"], nested].map((attributes, index) => ({ ...variant(1000), id: `v${index}`, name: "Size", sku: "S", attributes })) };
    vi.mocked(getBySlug).mockResolvedValue(row as unknown as DetailRow);
    const detail = await getProductDetail("a-product");
    expect(detail!.variants.slice(0, 4).map((v) => v.attributes)).toEqual([{}, {}, {}, {}]);
    const attributes = detail!.variants[4]!.attributes as typeof nested;
    attributes.dimensions.labels.push("changed");
    expect(nested.dimensions.labels).toEqual(["small"]);
  });
});
