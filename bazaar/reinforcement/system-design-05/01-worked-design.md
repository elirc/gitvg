# Worked design: Design a cached catalog whose fast results remain correct

## Start with a bounded user journey

A visitor browses a store in one locale and currency. An editor changes a product. Cached list/detail views converge according to an explicit freshness policy, while private or currency-dependent fields never leak through an incomplete key.

The invariant is: **A catalog response is shared only across equivalent authorized request representations, and invalidation cannot be undone by accepting a stale in-flight fill under the proposed generation policy.**

Non-goals: Do not add a CDN, distributed lock, event bus, and search cluster simultaneously. Begin with the actual cached representation and the consistency required for catalog display; checkout authority is a separate design boundary.

Before choosing infrastructure, write three acceptance examples: an ordinary successful operation, a repeated or conflicting operation, and an unavailable dependency. Define what the user can still do in each case. A phrase such as highly available is incomplete until you name the operation and the behavior allowed when a dependency fails.

## Worked target architecture

This is the teaching design to evaluate, not a deployment inventory. [Source observations](README.md) distinguish what is present from what is proposed.

```mermaid
flowchart LR
    Visitor[Storefront] --> API[Catalog API]
    API --> Cache[(Representation cache)]
    API --> Catalog[(Authoritative catalog)]
    Editor[Catalog editor] --> Write[Authorized write]
    Write --> Catalog
    Write --> Intent[Invalidation intent]
    Intent --> Cache
```

Define the cached function before defining its key. If the payload includes store-specific, localized, or currency-specific data, those dimensions affect sharing. If a conversion occurs after a neutral cached result is read, currency might belong outside that inner key. Private representations need their own boundary rather than a frontend decision to hide fields.

Choose a freshness contract per endpoint. A public browsing page may tolerate a bounded stale interval, while a final inventory or price acceptance decision must use its authoritative contract. Stale-while-revalidate is not a universal instruction to serve old values for every operation. The inspected package contains several policies; naming the class does not establish which one a caller uses.

Protect against the late-fill race in the proposed design by associating loads with a generation and accepting a fill only if the generation still matches. In a shared remote store, comparison and publication need an appropriate atomic boundary. A process-local SingleFlight reduces duplicate loads only within that process and key scope.

When the cache is unavailable, decide whether an origin bypass is permitted, how it is bounded, and what overload response protects the origin. A cold cache can be a much larger load event than the normal miss rate suggests. An empty successful response is not an honest fallback for an unavailable catalog unless the contract explicitly says so.

## Read the diagram as a set of obligations

For each arrow, state the caller, trust context, timeout or transaction boundary, and observable outcome. Label a database write differently from a notification hint or a local draft update. A line crossing into a worker or provider is a potential failure window; it does not inherit atomicity from an earlier database transaction.

Choose one authoritative record for each decision. Derived caches and UI projections can be rebuilt only if the source of truth and reconstruction policy are clear. A read replica or cached response can be appropriate for some reads while being inappropriate for the admission decision that protects the invariant. Name that distinction before adding either component.

## First implementation slice and later growth

The first proposed slice should support the bounded journey with the existing architecture wherever possible. Include contract validation, authorization, the decisive state transition, a truthful response, and the focused regression that rejects the named failure. If the existing code already meets the behavior, the useful work is characterization and evidence rather than replacement.

Scale in response to a specific bottleneck. More stateless API instances may help request handling while leaving a hot row, connection limit, provider quota, or downstream queue unchanged. A queue can smooth a burst but cannot make sustained arrival exceed processing capacity indefinitely. A cache can reduce eligible reads but adds identity and freshness obligations.

Explain one alternative that could be correct under different requirements. Use the [decision record](05-design-decisions.md) to state the cost of your choice and the observation that would make you reconsider it. The goal is a design another engineer can challenge with a concrete failure, not the largest possible collection of boxes.
