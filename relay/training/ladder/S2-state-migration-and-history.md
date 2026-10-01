# S2: Migrating workflow state in flight: linear → DAG, and taming history

**Scenario.** Relay has two executors: linear (`executeVersioned`) and DAG (`executeDagVersioned`), which have already drifted (review #25). Product wants to delete
the linear engine: every relay becomes a DAG (`linearToDag` exists in `packages/shared/src/dag.ts`). At the same time `RunEvent` is 300 GB and growing
(fan-out relays with 5,000 items write ~15k events per run), and the run page must stay under 300 ms p95.

**Constraints**
- 40k runs are in flight at any moment, some `waiting` for days. Zero lost or duplicated side effects during the migration.
- `StepRun` ids for linear runs are step ids. For DAG runs they're node ids. The migrated run must resume correctly.
- No downtime. Postgres 16. Workers are deployed in a rolling fashion (old and new code run side by side for about 15 minutes).
- History must stay available for 90 days for support, and 13 months for billing disputes (metering, S12).

**Deliverable: a migration plan + history design (≤ 4 pages)**
1. Expand/contract plan ([curriculum 07](../../../../opusorganize/apprenticeship/curriculum/07-zero-downtime-migrations.md)): new columns and tables, dual-read, a backfill of `RelayVersion` (new versions or rewritten
   definitions? immutability says…), the cut-over flag, and the contraction.
2. The in-flight rule: which runs migrate, which finish on the old executor, how a mixed-version fleet avoids executing a run with the wrong engine (hint: a run-level
   `engineVersion` + the lease from M2).
3. A state migration function for checkpoints (`StepRun` → node checkpoints) with a verification query that proves nothing was lost.
4. History: event taxonomy (transitions only), per-run caps, **continue-as-new** for huge fan-outs (what it means in Relay's model), monthly partitioning, archival to
   object storage, and paging on the API. A size budget per run.
5. Rollback: at each phase, how you go back, and what's irreversible.

**Explain before touching**: list the exact tables, columns and indexes you'd add or drop, and estimate the backfill duration (rows/s you'd trust on this DB).

Answer: `../_answers/ladder-S2.md`
