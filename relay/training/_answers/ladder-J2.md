# J2: reference answer

## Explain-before-touching
1. `RelayVersion.definition.steps[i].config.values.email` (JSON) → `RelayDefinitionSchema.parse` (`worker.ts:248`) → `executeRun` → `deps.renderConfig` (`worker.ts:94-98`): renders
   **only** `typeof v === "string"` at the top level, so `values` (an object) passes through untouched → `runAction` → `action.input.parse` (zod accepts any record) →
   `deriveIdempotencyKey("naturalKey")` hashes the *unrendered* values → `sheetlite.execute` → `POST /sheetlite/rows` with `Idempotency-Key: signups:<hash>`.
2. `naturalKey`: `sheetId + sha1(JSON.stringify(values))` (`connectors/src/sheetlite.ts:28-34`). Unrendered values are identical for every run → the same key → the farm returns the
   first run's row (`201`, cached) → the step "succeeds", and no row is written. That's why rows *vanished* instead of duplicating.
3. A literal template is worse than a failure: the run is green, the customer's data is silently wrong, and nobody gets paged. "Fail loudly" is recoverable (fix the mapping and replay).
4. `expr`: `renderDeep` unit tests (nesting, arrays, type preservation, single-pass injection, missing path → `ExprRenderError`). Engine: one executor test asserting the rendered input
   reaching `runAction` has no `{{`. Plus the lab check.

## Reference change
```ts
// packages/expr/src/render.ts
export function renderDeep(value: unknown, scope: Scope): unknown {
  if (typeof value === "string") return render(value, scope);          // single pass, type-preserving
  if (Array.isArray(value)) return value.map((v) => renderDeep(v, scope));
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, renderDeep(v, scope)]));
  return value;
}
```
`worker.ts` `renderConfig` becomes `renderDeep(config, scope)`, and the DAG path uses the same helper. Don't render object **keys** (injection surface, and nobody needs it).

## Follow-up ticket they should file
"`naturalKey` for SheetLite dedupes identical rows across runs forever. Scope the key to the logical effect: `${runId}:${stepId}` for 'log this signup', or content-based only when the
builder opts into 'never write the same row twice'." (review #9)
