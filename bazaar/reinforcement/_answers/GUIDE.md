# Sealed reasoning: Bazaar

Read after writing your own attempt. This guide answers only the new reinforcement exercises; it does not disclose the existing incident solutions.

## Expiry arithmetic

A two-second write at 1000 expires at 3000. A read at 2999 hits; 3000 and 3001 miss. Use >= at the boundary. Keep values and expiry together so overwriting cannot retain an old expiry.

Map.has or an entry wrapper distinguishes a miss from falsy stored data. Undefined is rejected because it is the miss sentinel in this teaching contract. Null is allowed. The reference removes expired entries lazily on read, so delete's physical-entry semantics differ from “was this entry fresh?”

## Application evidence

The current InMemoryCacheStore stores values in a Map and does not use TTL. Its tests cannot validate expiration simply because its TypeScript interface mentions a TTL argument. That fake may be suitable for some unit tests; name its limits.

ReadThroughCache's hit check correctly distinguishes undefined from other values. The remaining question is wiring and adapter behavior at the relevant application boundary. A correct cache library does not make an uncached endpoint cached.

## Counterexample test

Change `>=` to `>`: the exact-expiry case must fail. Change the hit check to truthiness: false/zero cases must fail. Advance the injected clock directly; no timers or service process are needed.

## Reference limits

`reference.mjs` implements the simplified contract in this pack. It is not a production patch or a recommendation to replace existing library behavior. The app transfer requires its own tests, source review, and runtime evidence.
