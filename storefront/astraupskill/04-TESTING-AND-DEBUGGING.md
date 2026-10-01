# Connect mock contracts to production call sites

The service suite replaces repository exports and calls the actual catalog service. A twelve-card regression requires one count call and one page call, and explicitly requires no findPrimaryImage or sumVariantStock calls. It verifies returned images, positive-stock behavior and actual variant pricing when a denormalized summary is stale. A second case covers null summaries and a row whose variants are absent.

The repository boundary suite calls the production functions with a query-spying Prisma client. It checks that category counts, product counts and list queries contain the same variant-existence predicate. It also inspects the page select: only required variant fields, one cover image, and deterministic image ordering. These assertions ensure that a service mock promising batched data corresponds to the real adapter query.

Detail tests pass null, scalar and array attribute values and require empty objects. A nested accepted object is then mutated through the returned DTO; the original fixture must remain unchanged. This catches the difference between a shallow spread and the deep ownership guarantee. URL tests cover partial numeric strings, unsafe integers, repeated parameters, whitespace and canonical link generation.

The project's existing component tests still verify card and grid rendering. The real products page was inspected and changed to consume complete items, so the new service helper is not disconnected from the application. Typechecking validates the expanded row inference and DTO compatibility. Lint enforces the architectural import boundaries, and the production build checks framework integration.

When a typecheck reports that Prisma has no exported generated types, first generate the client from the checked-in schema. Do not weaken types or add any casts to hide missing generated code. When a test fails, distinguish malformed fixtures from a real missing behavior; keep valid positive controls so a mapping that returns no products cannot satisfy all assertions.

## Source excerpt

From [server/data/catalog-boundaries.test.ts](../server/data/catalog-boundaries.test.ts).

```ts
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
```

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
