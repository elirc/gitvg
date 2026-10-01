# Lab A: Canonical public catalog keys

Make request-equivalence decisions visible and testable.

## Exact teaching contract

Export `catalogKey({store,locale,currency,query=''})`. Inputs are strings. Trim store and require nonempty; preserve its case. Normalize locale to lowercase and allow only en-us/fr-fr. Normalize currency to uppercase and allow USD/EUR. Trim query, collapse internal whitespace to one space, and lowercase. Reject empty store or unsupported locale/currency with RangeError. Return JSON.stringify of `['catalog-v1',store,locale,currency,query]`. Extra input properties are ignored by this public teaching contract; it must not be used for personalized output.

## Work the examples before the implementation

Compare en-US/usd/` Red  Hat ` with en-us/USD/`red hat`. Then change only store case or currency and predict whether keys stay equal.

Read `check.mjs`, write expected results for two cases, and then run it. The starter deliberately throws `Not implemented`. Implement `exercise.mjs` yourself and keep the supplied assertions unchanged. Add one test for an edge that is not already asserted, then demonstrate a plausible wrong implementation fails it.

From this lab directory:

```powershell
node --test check.mjs
```

The file is explicitly named `check.mjs` rather than a test/spec filename so conventional app test discovery does not collect an unfinished teaching exercise. There is no npm install, database, network, paid model, or payment call. These are small JavaScript models; types and application integration are separate practice tasks.

## Connect the model to the application

Enumerate the real storefront result dependencies and choose a separate family or bypass for personalized results. Add a caller-level assertion that the appropriate key is used.

Record what is simplified: input validation already assumed, event ordering promised by the caller, a missing persistence layer, or an injected clock. A passing model is useful only when you can name the guarantee the real app still needs.

After your own attempt, read [the reasoning guide](../../_answers/GUIDE.md). The separate reference is checked with:

```powershell
node check.mjs --reference
```

This second command verifies the author's answer, not your solution. If your solution differs but meets every stated contract, compare invariants and failure cases instead of matching lines. Save the failing output, corrected output, your extra assertion, and a short explanation of why the correction is sufficient for this model.
