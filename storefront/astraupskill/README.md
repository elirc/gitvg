# A consistent catalog without per-card queries

Storefront is a Next.js, TypeScript and Prisma learning project with an existing curriculum and architectural decision records. This companion course improves the implemented catalog read path. It does not claim to implement the future cart, checkout or administration sprints described in the product specification. Begin with docs/curriculum/SPEC.md and the decisions about service DTOs, integer money and URL-backed pagination.

The completed work aligns category counts with the buyable-product filter used by catalog lists. It returns complete card data from the page repository instead of asking the page component to make separate image and stock reads for every card. Display prices come from current variants even when a product's denormalized price window is missing or stale. Detail attributes become owned plain-object values, and page URLs accept only complete positive safe integers.

You should be comfortable with promises, array transformations, TypeScript interfaces and basic SQL filtering. A repository owns database access. A service converts repository rows into public view models. A denormalized value is a stored summary that must be maintained when its source changes. An N+1 pattern issues additional reads for each item in an already fetched list; batching removes that growth in repository calls.

Install with the project's pinned pnpm version and lockfile, generate the Prisma client, and use the finite test, typecheck, lint and build commands in VERIFICATION. Client generation does not initialize a database. Unit tests replace data access and check real mapping and query construction. Build verification uses the existing no-database behavior and must not be interpreted as a successful live catalog request.

Read the codebase map and concepts, then compare the worked change with original snapshots. Try the practice cases before checking the solutions. Finish by tracing a twelve-card page through the service and UI, counting repository calls and identifying which fields cross the boundary.

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
