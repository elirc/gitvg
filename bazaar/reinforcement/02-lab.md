# Isolated lab: A clock-injected TTL cache

This is a small executable model, deliberately separate from the application. It uses Node's built-in test runner and has no package install, service, database, network call, or paid API dependency. It is JavaScript so you can focus on behavior first; the transfer task connects it back to this repository's JS/TS code.

## Contract

Implement `createTtlCache(now)` returning synchronous `set(key, value, ttlSeconds)`, `get(key)`, and `delete(key)` methods.

- `now()` supplies monotonic milliseconds. Keys are strings. Values may be any value except undefined; reject undefined with TypeError.
- TTL must be a finite nonnegative number in seconds; reject invalid TTL with RangeError.
- A write replaces the value and expiry. Expiry is `now() + ttlSeconds * 1000`; a read at or after expiry misses and removes the entry.
- TTL zero expires immediately. A miss returns undefined. Preserve falsy values including null while fresh.
- delete returns true only when a physically stored entry was removed; it may remove an expired entry that has not yet been read.

This model is synchronous and does not implement the application's async CacheStore interface, background refresh, key scoping, or memory bounds.

## Work sequence

1. Read `lab/contract-check.mjs`. Predict the output of two cases on paper before editing anything.
2. Run the command below. The checked-in starter throws `Not implemented`; this first failure is intentional.
3. Implement only `lab/exercise.mjs`. Keep the tests unchanged until the supplied contract passes.
4. Add one test from your own boundary case. Explain which plausible wrong implementation it rejects.
5. Change one line of your implementation to a plausible mistake and show a test turns red. Undo only that experimental change.
6. Write down the distinction between this pure model and the real app boundary. Continue to [transfer](03-transfer.md).

From this pack's directory:

```powershell
node --test lab/contract-check.mjs
```

Or from the repository root, use `reinforcement/lab/contract-check.mjs` in that command.
Node 22.16.0 was available during authoring; no dependencies are needed for these `.mjs` files.

## Debugging prompts

- Is the TTL unit seconds while the clock unit is milliseconds?
- Does equality at the expiry boundary count as fresh?
- Do false and zero survive your hit check?
- Does overwriting a key replace both value and expiry?

## Completion evidence

Record the input, expected result, actual result, and the first place they diverge. A passing test with an assertion deleted does not count. Leave the app's source untouched while solving this lab.

After your attempt, compare [the reasoning guide](_answers/GUIDE.md). The separate reference implementation is checked with:

```powershell
node lab/contract-check.mjs --reference
```

That command exercises the answer, not your solution. It is for comparison after the attempt and for validating the teaching material.
