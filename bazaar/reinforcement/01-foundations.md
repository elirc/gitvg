# Foundations: Deterministic time, cache contracts, and honest test doubles

## Read the contract and the fake separately

Open `CacheStore`, `ReadThroughCache`, and `InMemoryCacheStore` in `packages/cache/src/index.ts`. Write the signatures of get/set/delete. Identify where ttlSeconds is supplied and whether the in-memory implementation uses it. This is a concrete source finding; it does not prove a running storefront uses this cache.

Follow `CatalogService.readForStorefront`. Record what happens to missing or inactive products and which fields the projection exposes. Then locate the storefront caller. Draw a solid arrow only for a call you found, and a dotted arrow for a proposed cache integration.

## Miss is not falsy

For cached values `0`, `false`, `''`, `null`, and `undefined`, decide which means a cache miss under the CacheStore contract. Compare `if (cached)` with `if (cached !== undefined)`. Explain the business error if a legitimate free price or false flag were mistaken for an absent value.

## Time is an input

A key is written at 1000 ms with a TTL of two seconds. Predict reads at 2999, 3000, and 3001. State whether expiry is inclusive. Explain why a wall-clock sleep test is slower and less precise than advancing a supplied clock.

Do not infer that an injected clock protects against all real-world clock changes. The lab assumes a monotonic millisecond clock. Redis expiry, distributed invalidation, and memory eviction are separate contracts.

## Before you code

Write one prediction you are least sure of and name the smallest observation that would settle it. Distinguish a fact you read in source from behavior you actually ran. Use the source map in [README](README.md) to check the exact files.
