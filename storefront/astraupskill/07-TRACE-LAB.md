# Trace a twelve-card category request

Open /products?category=audio&page=2&sort=price_asc. The server page awaits searchParams and calls parseCatalogParams. The category remains audio, page becomes the safe integer two, and the known sort value is retained. Category navigation obtains filtered product counts. listCatalog counts products with variants in audio and computes totalPages before deciding the clamped page and skip offset.

Suppose the total is twenty. Page two is valid, skip is twelve, and the page repository returns at most twelve rows in the existing SQL price order with its final ID tie-break. Each returned row already contains current variant price/stock fields and its selected cover image. The service builds Money values in USD, determines whether prices vary, tests for a positive-stock variant and projects a small image object or null.

The products page gives those complete DTOs to ProductGrid. Each ProductCard renders heading, formatted price, image fallback and its disabled future cart affordance. There is no loop calling separate image and stock services. Count the repository calls at the application boundary and distinguish that number from the internal SQL statements Prisma may issue to batch relation loading.

Now corrupt only a product's stored minPriceCents summary in your fixture. The displayed price still follows actual variants, but the existing SQL price ordering can remain stale until a writer repairs the summary. Explain why the read change deliberately does not sort the returned slice in memory. Such sorting would rearrange only one page and could not correct which products belong on that page.

Finally, remove a product between count and page read. The shared predicate keeps their definitions aligned but cannot freeze time across separate queries. The returned total may briefly describe the earlier population. Use this trace to separate filter consistency, deterministic ordering, display correctness and snapshot consistency instead of treating all four as a single pagination guarantee.

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
