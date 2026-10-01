# 05. Bazaar: interview preparation

A commerce catalog uses caching to accelerate repeated reads. Explain which request dimensions identify a result, how changed data invalidates it, and why a fast response can still be the wrong response.

This is an additive third block. Keep the [original foundations](../README.md) and [second practice block](../expansion-02/README.md). This block focuses on explaining, implementing, testing, and defending decisions under interview conditions. The scenarios are synthetic practice cases anchored to the source map, not claims of newly discovered application bugs.

## Start with one interview round

| Round | Practice | Timebox |
|---|---|---|
| 1 | [JavaScript reasoning and live coding](rounds/01-javascript.md) | 30 min per case |
| 2 | [React component and interaction interview](rounds/02-react.md) | 35 min per case |
| 3 | [TypeScript, schemas, and public contracts](rounds/03-typescript.md) | 25 min per case |
| 4 | [Asynchronous JavaScript and API boundaries](rounds/04-async-api.md) | 30 min per case |
| 5 | [Debugging and test-design interview](rounds/05-debugging.md) | 35 min per case |
| 6 | [Junior system-design and data-model interview](rounds/06-design.md) | 40 min per case |
| 7 | [Code-review and take-home defense](rounds/07-review.md) | 30 min per case |
| 8 | [Project explanation and behavioral interview](rounds/08-behavioral.md) | 25 min per case |

Each round has six project scenarios. That makes **48 scenario/round combinations**, not 48 unrelated production incidents. Revisit the same situation from different engineering roles: an algorithm can be correct while its UI ownership, API scope, or verification claim is wrong. Interviewer guidance is kept in a separate folder; close it until after your attempt.

Use the [coding challenge](coding/README.md), [study plan](STUDY-PLAN.md), [project defense](PROJECT-DEFENSE.md), and [scorecard](SCORECARD.md). The three complete mocks are [frontend](mocks/frontend.md), [full stack](mocks/full-stack.md), and [project defense](mocks/project-defense.md). The [all-project interview route](<../../../../opusorganize/junior-reinforcement/interview-03/README.md>) explains how to choose projects without trying to finish everything in one sitting.

## Six scenarios

1. **Currency is missing from the key:** Two storefront requests share a cache key even though one requests USD and the other EUR. A cache hit returns a well-formed but inappropriate response.
2. **A late loader overwrites invalidation:** A catalog loader reads an old snapshot; an editor changes the product and invalidates the cache; the old loader completes afterward.
3. **Normalization merges distinct requests:** A key normalizer lowercases every request field, including an opaque store identifier whose case may be significant.
4. **Pagination skips tied prices:** A page cursor contains only price. Several products have the same price, so the next page cannot distinguish already returned rows from unseen ties.
5. **Private content reaches a public cache:** A personalized catalog result is cached under the public key. A later anonymous visitor receives fields intended for another context.
6. **The cache fails during an ordinary read:** The cache backend is unavailable while the catalog database is still reachable. Product requirements must decide whether reads can fall back and what load that creates.

## Actual source to inspect

- [packages/cache/src/index.ts](<../../packages/cache/src/index.ts>)
- [packages/cache/src/index.test.ts](<../../packages/cache/src/index.test.ts>)
- [apps/api/src/catalog-service.ts](<../../apps/api/src/catalog-service.ts>)
- [apps/storefront/src/storefront-catalog.ts](<../../apps/storefront/src/storefront-catalog.ts>)
- [training/README.md](<../../training/README.md>)

Read current symbols and callers before attributing a guarantee to the application. A lab fixture may introduce an explicit version, policy, or field that the app does not have. The local Node challenge verifies its written teaching contract only. React sketches, TypeScript/JSDoc sketches, database plans, and browser claims require their own checks.

The intended audience is a junior software engineer practicing fundamentals and project explanations. Scoring is educational and is not an employer's hiring rubric or a guarantee of interview outcomes. Personal mastery starts **not assessed**.
