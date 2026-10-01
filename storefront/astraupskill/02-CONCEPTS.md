# Count consistency and bounded query growth

A category badge and a catalog page must describe the same population. If a category count includes products without variants while the list excludes them, the badge promises items the shopper cannot see or buy. Sharing the variant-existence predicate fixes that logical mismatch. It does not turn separate queries into a database snapshot: concurrent insertion or deletion can still change the population between count and page reads.

For twelve cards, the previous page loop performed twenty-four additional repository reads after fetching the page: one image and one stock aggregate per item. The new paged query selects the relation fields needed for all cards. Prisma may implement relation loading as several batched SQL statements, so the claim is bounded query growth, not necessarily exactly one SQL statement. The UI receives a complete DTO and performs no per-card database follow-up.

Prices have two roles. The denormalized minPriceCents column supports indexed SQL sorting, as ADR-0004 describes. Actual variants own the displayed price. A null summary must not become an invented zero-dollar offer, and a stale summary must not override the current variant amounts. This change computes the display range from selected variants while retaining the existing indexed sort. Future price-write paths still need to maintain the summary to keep sorting accurate.

Stock is an existence question for the card: at least one variant has positive stock. Summing positive and negative values can hide a buyable variant. The new mapping checks each variant for stock greater than zero. Money remains integer minor units and uses the project's existing Money constructor and single-store USD policy.

Finally, a DTO should own mutable nested values. A type assertion changes TypeScript's view but neither validates JSON shape nor copies it. cloneAttributes performs both the top-level shape check and the deep copy needed by the detail response.

## Source excerpt

From [server/services/catalog.ts](../server/services/catalog.ts).

```ts
function cloneAttributes(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return {};
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return {};
  return structuredClone(value) as Record<string, unknown>;
}
```

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
