# INC-003 — API replicas keep getting OOM-killed, and it's worst on Monday mornings

**Branch:** `training/incidents/003-run-list-memory` (base: `main` @ 4df694c)
**Severity (as paged):** SEV2 · **Your role:** on-call backend engineer

## What on-call saw

Staging runs production-shaped data: 41 orgs, 1.26M `payslips`. The largest org (Kestrel Logistics) has 9,800
workers and 26 monthly runs in DEU and PHL cycles. Release 1.3 went to staging on Friday and to production on
Monday at 07:40 UTC.

```
[alert] atlas-api  container restarts > 3 in 30 min (reason: OOMKilled, limit 1 GiB)     FIRING  Mon 08:55 UTC
[alert] atlas-api  p95(http.server.request.duration{method=GET}) > 1500 ms               FIRING  Mon 09:02 UTC
```

`dotnet-counters monitor -n Atlas.Api System.Runtime` on a surviving replica, 09:10 UTC:

```
GC Heap Size (MB)                          812
Gen 2 GC Count (since start)               61
LOH Size (MB)                              244
Allocation Rate (B / 1 sec)                412,338,176
% Time in GC since last GC (%)             38
ThreadPool Queue Length                    57
```

Request log sample (grepped from request logs, org added by hand):

```
09:11:03 GET /api/v1/payroll/runs?limit=20           200  2,431 ms   org=Kestrel
09:11:03 GET /api/v1/payroll/runs?limit=20           200  2,610 ms   org=Kestrel
09:11:04 GET /api/v1/payroll/cycles                   200      9 ms   org=Kestrel
09:11:05 GET /api/v1/payroll/runs?limit=20           200     18 ms   org=Fjord Design (12 workers)
09:11:06 GET /api/v1/workers?limit=50                200     22 ms   org=Kestrel
```

The HR portal's home dashboard calls `GET /api/v1/payroll/runs?limit=20` on load and every 60 s while it's
open. Monday 08:30–10:00 is when every HR team opens the portal. Database CPU is only 34%, and there are no
slow-query warnings over 500 ms.

## What changed

Release 1.3 contained one API change, `feat(payroll): show payslip count on the payroll-run index` (product ask:
"HR wants to see '9,800 payslips' next to each run without opening it"). It touched `PayrollContracts.cs`,
`PayrollMapping.cs`, `PayrollRepositories.cs` and `IPayrollRepositories.cs`, and added
`Run_list_reports_each_runs_payslip_count`. CI green and OpenAPI re-blessed. The PR description says:
"First attempt showed 0 for every run on the list. Fixed by loading payslips in the list query. Additive
v1 field, per ADR-0002 §1."

```
git -C C:\Users\Owner\Desktop\gitvg\atlas diff main...training/incidents/003-run-list-memory
```

## Your job

1. Explain why the run *list* is slow and memory-hungry for Kestrel but not for Fjord Design, while other
   Kestrel endpoints stay fast, and why the DB looks healthy. Put a number on what one list call for Kestrel materializes.
2. Fix it so the field stays (it's shipped, it's additive, clients may already read it) and the list is
   cheap again. Give at least two designs and pick one. Consider what happens to the number when a run is
   still in Draft.
3. Write the regression test. It must fail on this branch and pass on your fix. (Hint: the repo already has
   a query-count interceptor in `tests/Atlas.Api.Tests/Reporting/`. Ask whether counting queries is enough here.)
4. Answer: did this PR respect ADR-0002 §1 "evolution is by addition"? Is "additive" the only thing a
   reviewer should check for a new field?

Sealed answer: `training/_answers/INC-003.md`
