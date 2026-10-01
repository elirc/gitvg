# 05. Bazaar: reinforcement practice

Learn to test expiry without waiting and to recognize when a fake implements less than its advertised interface.

## What this adds

The existing incidents cover mismatched invalidation tags and personalized pricing. The source also provides a useful junior bridge: the in-memory cache accepts the interface but does not implement TTL expiry. This pack builds a clock-driven teaching cache and asks how that difference affects evidence, without repeating the incident fixes.

This pack complements the existing material below. Start after its basic orientation or on-ramp, before the advanced incidents. Source references describe files inspected on 2026-09-26; record your current commit and working-tree differences before transferring an exercise into the app. New lab contracts are explicitly simplified teaching contracts, not claims about existing product behavior.

- [training/README.md](<../training/README.md>)

## Four sessions, about 4–6 hours

| Session | Work | Evidence to keep |
|---|---|---|
| 1 · 45–60 min | [Foundations](01-foundations.md): read the named files and make predictions | Your annotated data flow and prediction table |
| 2 · 60–90 min | [Isolated lab](02-lab.md): implement the starter and add a boundary test | Failing result, passing result, and your explanation |
| 3 · 60–90 min | [Transfer and review](03-transfer.md): plan and, in your own practice branch, implement one small app change | A focused diff and the relevant app-level evidence |
| 4 · 45–60 min | [Checkpoint](CHECKPOINT.md): retrieval practice and a short defense | Score, limits of evidence, and one repeat date |

If setup blocks app work, finish the dependency-free lab and source-reading tasks. Mark the app transfer pending; lab success does not verify a React component, database, or deployed service.

## Source map

- [packages/cache/src/index.ts](<../packages/cache/src/index.ts>)
- [packages/cache/src/index.test.ts](<../packages/cache/src/index.test.ts>)
- [apps/api/src/catalog-service.ts](<../apps/api/src/catalog-service.ts>)
- [apps/storefront/src/storefront-catalog.ts](<../apps/storefront/src/storefront-catalog.ts>)
- [training/README.md](<../training/README.md>)

## Concepts to revisit when stuck

- [06-caching-correctness.md](<../../../opusorganize/apprenticeship/curriculum/06-caching-correctness.md>)
- [04-characterization-tests.md](<../../../opusorganize/apprenticeship/curriculum/04-characterization-tests.md>)

The [shared practice protocol](../../../opusorganize/junior-reinforcement/PRACTICE_PROTOCOL.md) explains evidence, Git hygiene, and when to use an agent. Keep answers closed until your own attempt is written. Your personal learning status starts **not assessed**.
