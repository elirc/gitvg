# M1 — The employment-cost report at 1.3M payslips (mid: plans, indexes, Postgres and SQL Server)

## Context
`GET /api/v1/reports/employment-cost?year=&month=` → `GetEmploymentCostReport` →
`ReportQueries.EmploymentCostByCountryMonthAsync` (`src/Atlas.Infrastructure/Persistence/Reporting/ReportQueries.cs`).
It joins `payslips → payroll_runs → workers`, filters `p.OrgId = @org AND r.State = 'Executed' AND
p.PeriodStart >= @m AND p.PeriodStart < @next`, projects amount columns, and **folds the sums in C#** "because
SQLite stores decimal as TEXT". The only secondary index on `payslips` is `(RunId)` (`PayrollConfigurations.cs`).

Staging now has production-scale data: **1.3M payslips, 11M payslip lines, 48 orgs, 30 months of history.**
Finance runs this report for every org on the 2nd of each month (48 calls in a burst), and the p95 is 6.2 s.

## Ticket
> **ATLAS-318** Employment-cost report must return in < 300 ms p95 for our largest org at current volume and
> keep doing so at 3× volume. No change to the response contract. We are also evaluating Azure SQL (see S1):
> whatever you do must have a SQL Server equivalent, and you must show the plan on both engines.

## Constraints
- The contract (`EmploymentCostRow`, v1 JSON) doesn't change. The totals must stay exactly equal (decimal, not
  double). The golden numbers in `ReportQueriesTests` / `ReportEndpointsTests` must stay green.
- CI has no database (`ci.yml`). Tests keep running on SQLite.
- The index must be deployable **during business hours** without blocking payroll prepares.

## Definition of done
1. A written **plan reading** for the current query: Postgres `EXPLAIN (ANALYZE, BUFFERS)` output (or, without
   Docker, the plan you predict and why), with the expensive node and its `rows removed by filter` circled.
2. One migration with the index (or indexes) you chose, created **online** (Postgres `CONCURRENTLY`, SQL Server
   `ONLINE = ON`). Include the exact DDL for both engines.
3. A decision, written as a mini-ADR, on whether to push `SUM` into SQL on Postgres/SQL Server while keeping the
   in-memory fold on SQLite (provider-conditional query) or to keep one query shape. Numbers, not vibes.
4. After-plan on the same data: which node changed, the buffers or logical reads before and after, and p95.
5. Tests stay green. Add one test that pins your index into the EF model (model metadata, not SQL).

## Explain before touching
1. Write the SQL EF sends today (use `ToQueryString()` in a scratch test). Which predicate is the most
   selective for one org and one month? Estimate the rows the DB examines vs. returns.
2. Candidate indexes: `(OrgId, PeriodStart)`, `(OrgId, PeriodStart) INCLUDE (RunId, WorkerId, gross_amount,
   employer_cost_amount, net_amount, gross_currency)`, `(PeriodStart)`. For each, say what the plan looks like and
   what it costs on insert (prepare writes ~10k payslips per run).
3. The join to `payroll_runs` filters `State = 'Executed'`. Where should that filter happen? Could a
   denormalized `payslips.is_executed` flag (or filtering by run ids first) beat the join? What does it cost
   the write path?
4. SQL Server: what are a **covering index**, a **key lookup** and **parameter sniffing** in *this* query? The
   largest org has 9,800 workers and the smallest has 12. What happens if the plan is compiled for the
   smallest org first?
5. How will you prove the improvement is real and not just a warm buffer cache?

<details><summary>Hints</summary>

- Postgres: `CREATE INDEX CONCURRENTLY … ON payslips ("OrgId", "PeriodStart") INCLUDE (…)`. In EF Npgsql:
  `.IncludeProperties(…)` + `.IsCreatedConcurrently()`. Concurrent builds can't run inside a transaction.
- SQL Server: `CREATE NONCLUSTERED INDEX … ON payslips (OrgId, PeriodStart) INCLUDE (…) WITH (ONLINE = ON)`.
  EF SqlServer: `.IncludeProperties(…)` + `.IsCreatedOnline()`. Read the plan with `SET STATISTICS IO, TIME ON`
  and the *actual* execution plan.
- Compare `shared hit` + `read` (Postgres) or `logical reads` (SQL Server), not only milliseconds.
- `docs/concepts/query-shape.md` is this repo's own argument for projections. It's a good read, and it isn't
  an answer key.
</details>

Sealed answer: `training/_answers/M1.md`
