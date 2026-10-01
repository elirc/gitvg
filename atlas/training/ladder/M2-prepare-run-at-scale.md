# M2 — Preparing a 25,000-worker payroll run inside a request (mid: N+1, batching, transaction size)

## Context
`POST /api/v1/payroll/runs` → `PreparePayrollRun.ExecuteAsync` (`src/Atlas.Application/Payroll/PreparePayrollRun.cs`).
For each active worker it awaits `records.ListForWorkerAsync(worker.Id)` (one query) and
`leave.ApprovedUnpaidDaysAsync(...)` (one query, once J2 is wired), calls the vendor calculator, and adds a
payslip. Then one `CommitAsync` inserts every payslip (~9 lines each). The idempotency guarantee is the unique
index `(PayCycleId, PeriodStart)`.

A new client, **Orbis Retail (PHL, 25,000 workers)**, signs next month. In a staging dry run with production-like
latency (1.2 ms DB round-trip), prepare took **71 s**, the Azure Front Door/ingress timeout is **60 s**, and the
HR user got a 504 while the server kept working and committed at 71 s. They clicked "Prepare" again at 65 s.

## Ticket
> **ATLAS-341** Prepare must complete for a 25k-worker org within the gateway timeout with headroom (target
> < 15 s server time), without changing payslip numbers or the idempotency contract. Longer-term async is
> tracked separately (S2). This ticket is the in-request fix.

## Constraints
- Payslip numbers must stay **identical**: `PayrollCalculatorGoldenTests`, `PreparePayrollRunTests` and
  `PreparePayrollRunVendorTests` stay green and unchanged.
- The Application layer can't see EF (`DependencyRuleTests`). Batching goes behind ports.
- The run stays **all-or-nothing** in this ticket (one transaction). Explain the cost of that choice.
- `IPayrollCalculationVendor` is per-worker today. Don't change the LedgerPay ACL contract in this ticket.

## Definition of done
- Round-trips for prepare are **O(1) in worker count** (a constant number of queries plus insert batches).
  Prove it with the existing `QueryCountingInterceptor` pattern (`tests/Atlas.Api.Tests/Reporting/`): same
  query count for 3 workers and for 300.
- The insert side is measured: how many statements does EF emit for 25k payslips + 225k lines, and what batch
  size did you choose (`MaxBatchSize`)?
- A written answer to "what happened to the second click at 65 s?", traced through `FindByNaturalKeyAsync`,
  the unique index and `AtlasExceptionHandler`. Fix what you find (or file it, with a test).
- A timing table: 1k / 10k / 25k workers on Postgres (compose), before and after. Without Docker, give an estimate
  with the arithmetic shown.

## Explain before touching
1. Count the round-trips today for N workers, including the vendor call and the commit. Where does the 71 s go
   (latency × round-trips vs. insert volume vs. change-tracker cost)? Make a prediction you can check.
2. What new port methods do you need (for example `ListForWorkersAsync(IReadOnlyCollection<Guid>)` returning
   histories grouped by worker, and a bulk unpaid-days query)? How do you keep `IN (@p0 … @p24999)` from hitting
   parameter limits (Postgres 65,535; SQL Server 2,100)?
3. EF change tracking for 250k new entities: what's `DetectChanges` doing, and does
   `ChangeTracker.AutoDetectChangesEnabled = false` during the build loop help here?
4. One transaction with 250k inserts: what locks and WAL does it produce, what does a concurrent
   `GET /payroll/runs/{id}` see, and what happens at 71 s if the client has gone away (`RequestAborted`)?
5. Which test proves the numbers didn't change? Which proves the query count is constant?

<details><summary>Hints</summary>

- `ComplianceRosterQueryCountTests` is the house template for a query-count guard.
  `ReportQueries.ActiveWorkersWithDocumentsAsync` is the house template for "two queries, stitch in memory".
- For a 25k-id set on Postgres, `WHERE "WorkerId" = ANY(@ids)` binds one array parameter. EF Npgsql translates
  `ids.Contains(x)` that way. SQL Server needs a TVP, JSON `OPENJSON`, or a join to the workers query itself.
- The worker set is already a query (`ListActiveInCountryAsync`). Can you join to it instead of shipping ids?
</details>

Sealed answer: `training/_answers/M2.md`
