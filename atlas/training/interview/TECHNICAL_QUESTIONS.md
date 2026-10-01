# 20 technical questions, all about Atlas

Answer out loud or in writing, closed-book, then check `training/_answers/technical-questions.md`.

## API design and compatibility
1. `PayrollRunDto.SelectedVendor` was added to v1 in place, but the payslip line grouping got `/api/v2`. What's the
   exact test you apply to decide? Give an Atlas change that *looks* additive but isn't.
2. v1 payslips are produced by flattening v2 (`PayslipV2Mapping.ToDto`). What single property of the calculators
   does byte-compatibility depend on, and how would you pin it with a test?
3. After 15 Jul 2027 v1 payslips should return 410. Where does that logic live, how is it tested without waiting,
   and what do you need to know before enforcing it?
4. Why does `POST /payroll/runs` return 201 for a new run and 200 for an existing one? What should a concurrent
   double-submit return, and what does it return today?

## Data, SQL, indexes
5. The cost report filters `payslips` by `OrgId` and a month. Design the index for Postgres and SQL Server, and explain
   INCLUDE, key lookups and index-only scans in terms of *this* query.
6. `payslips` has only an index on `RunId`. Which current or likely queries does that hurt at 1.3M rows?
7. Why are payroll totals computed in C# instead of `SUM()`? When would you change that, and how would you keep tests honest?
8. A migration renames `payslip_lines.Label`. Walk through what happens to the running revision, the canary and a
   traffic rollback. How should a rename ship?
9. `CREATE INDEX` on `payslips` during payroll day: what blocks, and what do you use instead on Postgres and on Azure SQL?

## Concurrency, idempotency, jobs
10. Two HR admins click "Prepare" for the same month at the same time. Trace both requests through
    `PreparePayrollRun`, the unique index and `AtlasExceptionHandler`.
11. Why is `Idempotency-Key` mandatory on `/execute` but not on `POST /payroll/runs`? Is that right?
12. With 3 API replicas, what happens to `OutboxRelay.DrainOnceAsync`? What would you change?

## Testing
13. `PayslipVersioningTests` says it proves v1 is byte-for-byte unchanged. Does it? What does it actually prove?
14. 925 tests were green on a change that made the payslip-history tab take 3.7 s. Which test layer could have caught
    it, and what would it cost to run in this CI?
15. How would you write a test that fails if a stub adapter like `NoUnpaidLeaveCalendar` is ever registered in production DI?

## Security
16. Which payroll reads check only `RequireUser()`? Why is that latent today, and what's the fix plus its test?
17. `RequestTelemetryMiddleware` sanitizes an inbound `X-Correlation-Id`. Why? What's the attack?

## Operations and observability
18. A 404 thrown by `GetPayslip`: what does `http.server.request.duration` record as `status`, and why?
    How do you fix the pipeline?
19. Liveness vs readiness in Atlas: what does each check, and why doesn't outbox lag gate readiness?
20. What happens today if Atlas is deployed with `ConnectionStrings__atlas` set but `Database__Provider` missing?
    Walk through `DependencyInjection`, `StartupTasks` and `StartupSelfCheck`.
