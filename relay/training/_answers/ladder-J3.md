# J3: reference answer

## Explain-before-touching
1. Unknown. A timeout means "no answer", not "didn't happen". MailPost may have queued the email. Retrying is safe only because the retry carries the **same key** (`runId:stepId`)
   and MailPost dedupes. SheetLite and CalendarLite are the same (keyed). ChatBox is **not** safe (`dedupeWindow`, which isn't enforced), so a timeout-retry can double-post. The builder
   should see that.
2. `makeHttp` (the SDK chokepoint) is the right place to *implement* abort (every connector gets it, and the lint rule already forbids raw fetch). The *value* comes from the step policy,
   passed via `ctx` (`ActionContext.timeoutMs`). Timeout in the connector → every connector re-implements it. Timeout only in the executor (`Promise.race`) → the socket keeps
   running, so the vendor call still completes and you lose the ability to cancel.
3. The step makes up to `maxAttempts` calls (≤ 10). If a run-level retry exists as well (incident 004's lesson: one layer only), the worst case is `maxAttempts × runAttempts`. Say it in the PR.
4. In-flight runs keep executing their pinned version, whose JSON has no `retry`, so they get the defaults, *including the new 30 s default timeout*. That is a behaviour change for
   legitimately slow steps on old versions. Call it out, or make the default "no timeout for versions created before X". The senior answer is to ship the default at 120 s first, then
   tighten it with data.

## Reference sketch
```ts
// packages/shared/src/relay-def.ts
export const StepRetrySchema = z.object({
  maxAttempts: z.number().int().min(1).max(10).default(4),
  timeoutMs: z.number().int().min(1_000).max(120_000).default(30_000),
});
export const RelayStepSchema = z.object({ …, retry: StepRetrySchema.optional() });
// connector-sdk/src/http.ts: request(spec, { signal })
res = await fetchImpl(url, { …, signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000) });
// executor.ts: retryPolicy(err, attempt, step.retry?.maxAttempts ?? MAX_ATTEMPTS)
```
The `AbortError`/`TimeoutError` is caught by the existing `catch` → `VendorDown` → retried with backoff. Emit `step.retry {attempt, reason: err.kind}`.

## Grading
Pass if they (a) abort the socket, (b) noticed the old-version behaviour change, and (c) didn't claim a timeout-retry is safe for ChatBox.
