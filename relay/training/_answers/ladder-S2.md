# S2: reference plan (linear → DAG, and history)

## Expand / migrate / contract
1. **Expand:** `Run.engine text NOT NULL DEFAULT 'linear'` (set `'dag'` for DAG versions at creation). `StepRun` is unchanged (node ids = step ids for converted linear relays, because
   `linearToDag` keeps step ids as node ids and adds a `trigger` node, which you should verify in `dag.ts:163`).
2. **New versions, not rewrites:** for each linear `RelayVersion`, insert a *new* `RelayVersion` (same relay, `version+1`, `definition = linearToDag(def)`, `status='published'`, with the old
   one retired). Immutability is preserved: old runs stay pinned to the old linear version and keep a readable history.
   **Gotcha that separates strong answers:** the two engines build different template scopes. Linear is `{trigger, steps: [{output}]}` (`executor.ts` `executeRun`), and DAG is
   `{trigger, ...outputsByNodeId}` (`dag-exec.ts:73`). So `{{steps.0.output.id}}` does **not** resolve on the DAG engine, and `linearToDag` copies config verbatim. The conversion must
   rewrite expressions (`steps.N.output.x` → `<id of step N>.x`) and prove it with `planRun`-style dry runs over recorded triggers before publishing.
3. **Dual executor behind a flag:** the new code can execute *both* engines. Rolling deploy: the old workers only know linear. A DAG run claimed by an old worker must be refused, so the lease
   claim includes `AND engine = ANY($supportedEngines)` (M2). Old workers ack and skip, and new workers pick it up.
4. **In-flight linear runs** finish on the linear engine (pin). A run that's `waiting` for days can optionally migrate: checkpoints map 1:1 (`stepId → nodeId`), plus a synthetic `trigger`
   checkpoint. Verification: `SELECT run_id FROM "StepRun" s LEFT JOIN nodes(new_def) n ON n.id=s."stepId" WHERE n.id IS NULL`, which must be empty before flipping `Run.versionId/engine` in one UPDATE.
5. **Contract:** once `count(runs where engine='linear' and status not terminal) = 0` for 7 days, delete `executeVersioned`, and later drop the default.

Backfill estimate: RelayVersions are small (thousands), so it's minutes. Checkpoint migration only for opted-in waiting runs.

## History
- **Taxonomy:** RunEvent = state transitions only (≤ ~4 per step). Heartbeats → lease columns (incident 005). Retries → one event per attempt with the reason.
- **Per-run budget:** e.g. 2,000 events. Fan-out items write *aggregated* progress (`fanout.progress {done: 3100, failed: 2}` every N items) instead of 3 events per item.
- **Continue-as-new** in Relay terms: a fan-out of 5,000 items becomes child runs (`Run.parentRunId`), each with its own small history and its own lease, and the parent waits on a
  count (a signal from children). The parent history stays O(chunks), not O(items).
- **Storage:** `RunEvent` partitioned by month on `at` (a declarative partition; the PK becomes `(runId, seq, at)`, or use a surrogate id). Retention: drop partitions > 90 days after
  archiving them to object storage (Parquet/JSONL per org per day). Billing needs 13 months → keep `UsageRecord` (tiny) for 13 months, not the events.
- **API:** `GET /api/runs/:id` returns the steps + the last 200 events + `nextCursor`. `/events?afterSeq=` pages. Run-page p95 is bounded by the page size, not the history size.

## Rollback per phase
Expand: drop the new columns (safe). New versions: re-publish the old version (the runs already created on the new version finish on the DAG engine, which is fine). Dual executor: flag
off → new runs are linear again. Checkpoint migration of waiting runs is **the one irreversible step**: keep `migratedFrom` + the old checkpoint ids to reverse it manually.

## Rubric
Immutability respected (new versions, not edits) · a mixed-fleet safety mechanism · a verification query before the cut-over · a history bounded by design (taxonomy + budget +
continue-as-new) · partitions + archive + retention matched to real needs · honest about the irreversible step.
