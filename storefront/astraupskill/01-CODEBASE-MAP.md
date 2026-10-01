# Repository rows become complete card values

The products page awaits searchParams and calls parseCatalogParams in lib/catalog-params.ts. That framework-free helper narrows sort to known values, trims category and validates page text. The page asks the catalog service for categories and a paginated result, then hands complete card DTOs to ProductGrid. It no longer loops over items and awaits image and stock helpers for each one.

server/services/catalog.ts contains the application-facing view models. listCatalog counts matching products, clamps the requested page and requests one bounded slice. The returned rows contain only the product fields, variant price and stock fields, and a selected cover image required by the cards. The service converts cents to Money and reduces the relation data to priceVaries, inStock and a small image object. Prisma-shaped relation arrays do not cross into the UI.

server/data/products.ts remains the only relevant location for Prisma queries. buyableProductWhere expresses the requirement for at least one variant and an optional category filter. Product listing and count use it, and server/data/categories.ts uses the same base predicate inside each category's product count. The existing SQL ordering and ID tie-break remain intact.

Detail reads still use getBySlug with the existing variants, images and categories. getProductDetail now normalizes attributes instead of asserting that every JSON value is a record. Scalars and arrays become an empty object, while accepted plain objects are deeply cloned. This prevents a consumer mutating nested DTO values from changing a repository fixture or cached object by alias.

The architecture rules remain enabled. Services import shared helpers and data access, components import services, and Prisma stays in server/data. Read ADR-0001 and ADR-0003 before moving a query into a component or returning a database row directly.

## Source excerpt

From [server/data/categories.ts](../server/data/categories.ts).

```ts
export function findCategoriesWithCounts() {
  return prisma.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: { where: buyableProductWhere() } } } },
  });
}
```

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
