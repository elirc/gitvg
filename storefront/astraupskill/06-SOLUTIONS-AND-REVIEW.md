# What a correct extension demonstrates

The category exercise should assert a relation count filtered by variants some, matching the page's shared buyableProductWhere condition. A live database test would additionally prove provider execution and actual returned counts for inserted rows. The unit fixture cannot prove that by returning a constant one; it proves the query's intended population. Keep that distinction explicit in any test report.

For the card exercise, use variants whose current prices disagree even when the product summary does not. The DTO should display the minimum actual price and priceVaries true. At least one positive stock value makes inStock true even if another fixture value is negative. An empty image selection becomes null. The service should still issue exactly one page call and one count call, with no per-item follow-ups. The database adapter may use multiple batched relation statements internally.

For the URL exercise, repeated values follow the existing first-value rule. An invalid first page value becomes one even if a later repeated value is valid. The href builder omits page one and the default newest sort. Leading zeros normalize through a numeric value, categories are trimmed, and URLSearchParams handles encoding. Partial text, fractions, exponent notation and unsafe integers must not become alternate representations of a page.

For the future price-write design, put Prisma operations in the data layer and business orchestration in a framework-free service. Update the variant and recompute the product summary in one transaction under a concurrency strategy appropriate to competing variant edits. Authorization belongs before mutation. Updating only the displayed card or sorting a fetched slice cannot restore the global SQL ordering needed for correct pagination.

Review existing decisions before adding another cache or DTO field. Preserve server-only boundaries, integer Money and explicit empty states. Do not claim the preserved ID tie-break is a new fix, or that the no-database build validates live query execution. The course should describe the precise behavior supported by the executed evidence.

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
