# Atlas flashcards (24)

Cover the right column. Every card points to a file or an exercise.

| # | Front | Back |
|---|---|---|
| 1 | What makes "prepare March twice" safe under a race? | Unique index `payroll_runs (PayCycleId, PeriodStart)` (`PayrollConfigurations.cs`). The `FindByNaturalKeyAsync` probe is only the friendly path. |
| 2 | …and what does the race loser get today? | A 500: the `DbUpdateException` isn't mapped in `AtlasExceptionHandler`. |
| 3 | Where is a run's calculation vendor decided? | `PreparePayrollRun`, once, as of the creation day, stored in `PayrollRun.SelectedVendor`. |
| 4 | Why are payroll totals methods, not SQL SUMs? | SQLite (the test provider) stores decimal as TEXT. `PayrollRun.Total*()` folds in memory. |
| 5 | Which routes *require* `Idempotency-Key`? | Paths ending `/pay` or `/execute` (`IdempotencyMiddleware.IsMoneyMoving`). |
| 6 | When does the idempotency store save a response? | Only for 2xx, after the use case commits, via its own `DbContext` (`EfIdempotencyStore`). |
| 7 | How does an event leave Atlas? | `IEventSink` → `OutboxEventSink` stages a row in the same transaction → `OutboxDrainService`/`OutboxRelay` deliver after commit, at least once. |
| 8 | What breaks with 3 replicas in the outbox? | No row claiming, so every replica delivers the same batch (duplicates). |
| 9 | Liveness vs readiness in Atlas? | `/health/live` checks nothing. `/health/ready` gates on the DB only and reports outbox lag. |
| 10 | What status does the duration metric record for a thrown 404? | 200. Telemetry sits inside `UseExceptionHandler` (M4 spike). |
| 11 | Default `Database:Provider` in `appsettings.json`? | `sqlite`. A missing config in prod means a local file per replica (review #3). |
| 12 | What does `NoUnpaidLeaveCalendar` return? | 0 for everyone. Unpaid leave is never deducted (J2). |
| 13 | v1 payslip is built how? | Flattening the v2 grouped DTO (`PayslipV2Mapping.ToDto`) + `Deprecation`/`Sunset`/`Link` headers. |
| 14 | What does `OpenApiDriftTests` *not* catch? | Serializer runtime behaviour, e.g. omitted nulls (INC-002). |
| 15 | Only secondary index on `payslips`? | `IX_payslips_RunId` (INC-001, M1). |
| 16 | Index for payslip history per worker? | `(WorkerId, PeriodStart)`, built `CONCURRENTLY` / `ONLINE = ON`. |
| 17 | Index for the org+month cost report? | `(OrgId, PeriodStart) INCLUDE (amounts, currency, RunId, WorkerId)`, covering, no key lookups. |
| 18 | Why did INC-003's list OOM with only 1 query? | `Include(Payslips)` materialized ~205k rows to compute a count. Over-fetching isn't N+1. |
| 19 | Why did INC-004's rollback increase errors? | The migration renamed columns, so the *old* revision was incompatible with the schema. Rollback routed 100% to it. |
| 20 | How should a column rename ship? | Don't, or expand (add + dual-write + backfill) → switch reads → contract (drop), across releases. |
| 21 | INC-005's worst harm? | Per-worker salary data in logs + SIEM export (data protection), not the cap. |
| 22 | Why did the log cap also kill metrics? | `LoggingMetrics`: metrics *are* log lines (ADR-0018). |
| 23 | Payroll reads' authz check? | `RequireUser()` only (`GetPayslip`, `GetPayrollRun`, `ListPayrollRuns`, `ListPayCycles`). Latent, since only OrgAdmin memberships exist. |
| 24 | How are payslips corrected? | Never updated (`PayslipImmutabilityTests`). A correction run or adjustment per `docs/runbooks/payroll-correction.md`. |
