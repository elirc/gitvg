# Trade-off drills — model answers (condensed)

## T1. In-memory totals
- **Failure modes of A:** transfer and memory grow with rows. Run detail for 10k workers loads ~90k line rows
  (`FindInOrgAsync` includes lines) to total payslips that don't need lines. The cost report pulls every payslip of the
  month. And the test provider silently decides the production query shape.
- **Tested by:** `PayrollCalculatorGoldenTests`, `ReportQueriesTests` (SQLite). Nothing tests Postgres.
- **Monitored by:** nothing specific. You'd want response bytes and duration per route (M4).
- **Revisit when:** any single call folds more than ~50k rows or ~10 MB, *or* the first time a customer's
  report p95 exceeds its SLO. Then pick B (with a Postgres/SQL Server contract test job) or C.
  The real fix is C: make CI able to run the production engine for a small, targeted suite.

## T2. Pinned vendor
- **Trade-offs:** A gives reviewed-numbers integrity and one resolution per run. It costs a stale engine for
  a run that sits in Draft across the switch date (intended), and you can't "move" an open run without a new
  prepare (there's no recompute; see J2's trap).
- **Failure modes:** a pinned vendor that's down at prepare means the prepare fails, and HR retries later
  (still pinned to the same vendor, and the resolution is re-run only because no run exists yet). A retroactive
  assignment (effective in the past) doesn't touch existing runs, which is correct and should be documented to
  customers. Per-payslip provenance (C) is unnecessary while a run has one vendor.
- **Monitored by:** vendor-calculation latency and error rate per vendor (doesn't exist, M4), plus shadow-run
  comparison reports (`ShadowComparePayrollRun`).
- **Revisit when:** a run must mix vendors (per-country runs already avoid this), or a vendor outage mid-prepare
  needs failover. Then pin per payslip.

## T3. Log-based metrics
- **Evidence against A today:** statuses are wrong for every thrown error (M4 spike: 401 recorded as 200), there's
  no route tag, and the metrics die with the log pipeline (INC-005). The "one-file swap" claim is *true*:
  only `RequestTelemetryMiddleware` calls `IMetrics` (grep). That's also a sign of how little is measured.
- **Revisit when (measurable):** the first time an incident timeline says "we couldn't tell which route or
  tenant" or "metrics were missing during the incident". Both already happened in this pack's scenarios.
  So: now, as part of S1 (Azure Monitor / OTel exporter behind the same port).

## T4. In-process outbox dispatcher
- **At 1 replica:** fine. The durable table does the work, and failure is lag, not loss (the outbox-stall
  drill proved it).
- **At 3 replicas:** three drains select the same due rows (no `SKIP LOCKED`/claim), so partners get duplicates
  on most events. Serial delivery with a 10 s timeout means one slow partner delays everyone.
- **B becomes mandatory** at the first scale-out beyond 1 replica (S1), unless row claiming is added.
  **C** when per-endpoint isolation, fan-out volume (thousands of events/min) or cross-service consumers
  appear. The outbox table stays the source of truth either way. A broker moves the at-least-once problem,
  it doesn't remove it (ADR-0011).
