import { beforeEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({ product: { findMany: vi.fn(), count: vi.fn() }, category: { findMany: vi.fn() } }));
vi.mock("@/server/data/client", () => ({ prisma: db }));
import { countProducts, findProductsWithVariants, listPaged } from "./products";
import { findCategoriesWithCounts } from "./categories";

beforeEach(() => vi.resetAllMocks());

describe("catalog repository boundaries", () => {
  it("applies the same buyable predicate to category counts, product counts and listings", async () => {
    await findCategoriesWithCounts();
    await countProducts({ categorySlug: "audio" });
    await listPaged({ skip: 0, take: 12, sort: "newest", categorySlug: "audio" });
    await findProductsWithVariants({ categorySlug: "audio" });
    expect(db.category.findMany).toHaveBeenCalledWith(expect.objectContaining({
      include: { _count: { select: { products: { where: { variants: { some: {} } } } } } },
    }));
    const where = { variants: { some: {} }, categories: { some: { slug: "audio" } } };
    expect(db.product.count).toHaveBeenCalledWith({ where });
    for (const [query] of db.product.findMany.mock.calls) expect(query.where).toEqual(where);
  });

  it("selects only card relation fields and one deterministically ordered cover per page product", async () => {
    await listPaged({ skip: 12, take: 12, sort: "price_asc" });
    expect(db.product.findMany).toHaveBeenCalledOnce();
    expect(db.product.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 12, take: 12,
      select: expect.objectContaining({
        variants: { select: { priceCents: true, stock: true }, orderBy: { priceCents: "asc" } },
        images: { select: { url: true, alt: true }, orderBy: [{ isPrimary: "desc" }, { position: "asc" }, { id: "asc" }], take: 1 },
      }),
    }));
  });
});
