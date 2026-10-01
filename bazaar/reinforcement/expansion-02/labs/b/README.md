# Lab B: Reject a fill from an invalidated generation

Expose the stale-refill race independently of timers and remote cache setup.

## Exact teaching contract

Export `createGenerationCache()` with capture(key), invalidate(key), fill(token,value), and get(key). Generation starts at zero per key. capture returns a new `{key,generation}` token. invalidate increments generation even for a missing key and deletes the stored value. fill returns false without writing if token.generation differs from current generation; otherwise stores value and returns true. get returns undefined for a miss. Values are synthetic non-undefined data. Tokens are trusted in-process values. No TTL or cross-process atomicity is modeled.

## Work the examples before the implementation

Capture A/0, invalidate A, and try filling with the old token. Compare with a token captured after invalidation and with an unrelated B token.

Read `check.mjs`, write expected results for two cases, and then run it. The starter deliberately throws `Not implemented`. Implement `exercise.mjs` yourself and keep the supplied assertions unchanged. Add one test for an edge that is not already asserted, then demonstrate a plausible wrong implementation fails it.

From this lab directory:

```powershell
node --test check.mjs
```

The file is explicitly named `check.mjs` rather than a test/spec filename so conventional app test discovery does not collect an unfinished teaching exercise. There is no npm install, database, network, paid model, or payment call. These are small JavaScript models; types and application integration are separate practice tasks.

## Connect the model to the application

Draw the real load/update/invalidate timeline. Identify where a shared cache or database revision comparison would have to be atomic. Do not label this local model a distributed fix.

Record what is simplified: input validation already assumed, event ordering promised by the caller, a missing persistence layer, or an injected clock. A passing model is useful only when you can name the guarantee the real app still needs.

After your own attempt, read [the reasoning guide](../../_answers/GUIDE.md). The separate reference is checked with:

```powershell
node check.mjs --reference
```

This second command verifies the author's answer, not your solution. If your solution differs but meets every stated contract, compare invariants and failure cases instead of matching lines. Save the failing output, corrected output, your extra assertion, and a short explanation of why the correction is sufficient for this model.
