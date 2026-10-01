# Senior trade-off drills: "Why?" for four Atlas decisions

For each one, write your own version of the missing parts **before** reading the model's, then compare. The
format: Problem → naive approach → where it fails → options → trade-offs → choice → failure modes → how it's
tested → how it's monitored → when to revisit.

---

## T1. Totals folded in memory instead of `SUM()` in SQL
- **Problem:** run totals and cost reports must be exact decimals.
- **Naive:** `SELECT SUM(net_amount)` in SQL.
- **Where it fails (here):** SQLite, the test provider, stores `decimal` as TEXT, so `SUM` is wrong or unsupported
  (`PayrollConfigurations.cs` GOTCHA comments).
- **Options:** A) fold in memory everywhere (chosen, `PayrollRun.Total*()`, `ReportQueries` fold). B) a
  provider-conditional SQL aggregate. C) test on Postgres (Testcontainers) and aggregate in SQL.
- **Trade-offs:** A keeps one code path the tests exercise, but transfers every row. B is fast in prod but the
  prod path is untested. C is correct and fast but CI needs Docker, and `ci.yml` promises "no database, no Docker".
- **Your job:** fill in failure modes, testing, monitoring and "revisit when" with numbers from M1. What row
  count per call makes A indefensible?

## T2. The vendor pinned on the run at creation
- **Problem:** orgs can switch payroll vendor mid-quarter (S12).
- **Naive:** resolve the vendor when computing, or at execute.
- **Where it fails:** a switch effective tomorrow would recompute or execute a run whose numbers a reviewer approved
  on the other engine (`PayrollRun.SelectedVendor` comment, `PreparePayrollRun.cs`).
- **Options:** A) pin at creation (chosen). B) pin at approval. C) store per-payslip provenance.
- **Your job:** trade-offs, failure modes (what if the pinned vendor is down at prepare? what about a
  retroactive assignment?), tests (`PreparePayrollRunVendorTests`, `VendorSelectionTests`), monitoring, revisit.

## T3. Log-based metrics behind `IMetrics` instead of OpenTelemetry (ADR-0018)
- **Problem:** operate without buying an observability platform. CI can't run one.
- **Naive:** add an APM SDK everywhere, or log free text.
- **Options:** A) metrics as structured log lines behind a port (chosen). B) OTel SDK + exporter. C) nothing.
- **Your job:** use INC-005 and M4's spike as evidence. What does A cost when logs are capped or when the
  status tag is wrong? Is the "one-file swap" claim true? (Check who else calls `IMetrics` today.) Write the
  "revisit when" as a measurable trigger.

## T4. The in-process outbox dispatcher instead of a broker (ADR-0011)
- **Problem:** deliver events and webhooks reliably after commit.
- **Naive:** call webhooks inside the use case (the original flaw #4).
- **Options:** A) outbox table + a hosted drain service in the API process (chosen). B) outbox + a separate
  dispatcher process. C) outbox → Service Bus → consumers.
- **Your job:** evaluate A at 1 replica vs 3 replicas (`OutboxRelay` has no row claiming), and against serial
  delivery with a 10 s timeout (`HttpWebhookTransport`). When does B become mandatory? When does C?

Model answers: `training/_answers/tradeoffs.md`
