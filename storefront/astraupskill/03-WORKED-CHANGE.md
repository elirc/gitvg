# Replace the actual listing follow-up loop

Start at app/(storefront)/products/page.tsx rather than adding an unused batch helper. The old page iterated over listCatalog items, awaited getCardImage, then awaited getCardStock, and assembled a second products array. Removing that loop is the integration step that makes the repository improvement affect the real route. ProductGrid now receives the service's complete items directly.

listPaged selects variant priceCents and stock and one image per product. Image ordering prefers isPrimary, then position, then ID as a deterministic final tie-break. Selecting only URL and alt avoids returning unrelated image columns. The service filters a defensively encountered variantless row and computes minimum and maximum from real variant prices. A missing denormalized window no longer implies free merchandise.

The shared buyableProductWhere function is exported within the data layer. Category counts call it without a category argument because the enclosing relation already selects each category's products. List and count pass an optional category slug. This keeps the inclusion rule in one place without moving database knowledge into the UI.

parseCatalogParams replaces parseInt with full-string digit validation and a safe-integer check. Values such as 2x, 1.5 and 1e2 fall back to page one. Leading zeros in otherwise valid integer text normalize to the same numeric page. buildCatalogHref passes its inputs through the same normalization before emitting query parameters, so invalid fractional or infinite numbers do not produce unstable links.

The existing sort order still ends in an ID tie-break; that behavior was preserved rather than newly introduced. The delivered tests target the new inclusion, mapping, query-cost and ownership boundaries while retaining the earlier pagination, money and component coverage.

## Source excerpt

From [server/services/catalog.ts](../server/services/catalog.ts).

```ts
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
```

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
