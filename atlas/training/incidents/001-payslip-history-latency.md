# INC-001 — "My payslips" is slow, and getting slower every payroll

**Branch:** `training/incidents/001-payslip-history-latency` (base: `main` @ 4df694c)
**Severity (as paged):** SEV3 → SEV2 after payroll day · **Your role:** on-call backend engineer

## What on-call saw

Release 1.1 shipped `GET /api/v2/workers/{workerId}/payslips` on Tuesday. The HR portal calls it when an
HR manager opens a worker's "Payslips" tab. Production data: 41 client orgs, **1.26M rows in `payslips`,
10.9M rows in `payslip_lines`**, the largest org (Kestrel Logistics, DEU+PHL) has 9,800 workers and 26
monthly runs.

```
[alert] atlas-api  p95(http.server.request.duration{method=GET}) > 1500 ms for 10 min   FIRING  Thu 09:14 UTC
[alert] atlas-db   CPU > 80% for 15 min                                                 FIRING  Thu 09:22 UTC
```

Metrics excerpt (log-derived, GET only — the metric has no route dimension, so ops split it by grepping paths):

| window | GET p50 | GET p95 | GET p99 | db CPU | "Payslips" tab opens / min |
|---|---|---|---|---|---|
| Mon (pre-release) | 21 ms | 140 ms | 390 ms | 18% | — |
| Wed | 23 ms | 1,480 ms | 2,900 ms | 41% | 35 |
| Thu 09:00–09:30 (payroll review day) | 60 ms | 3,700 ms | 9,800 ms | 86% | 140 |

App logs (one request, trimmed):

```
09:17:42.118 INF metric http.server.request.duration=3912.4ms {"method":"GET","status":"200"}   CorrelationId=7c1e…
09:17:42.119 WRN Microsoft.EntityFrameworkCore.Database.Command: Executed DbCommand (3,871ms)
  SELECT p."Id", p."CreatedAtUtc", p."OrgId", p."PeriodEnd", p."PeriodStart", p."RunId", p."WorkerId", …, p0."Id", p0."Kind", p0."Label", …
  FROM payslips AS p LEFT JOIN payslip_lines AS p0 ON p."Id" = p0."PayslipId"
  WHERE p."WorkerId" = @__workerId_0 AND p."OrgId" = @__orgId_1
  ORDER BY p."PeriodStart" DESC, p."Id"
```

`pg_stat_statements`, top query by `total_exec_time` since Tuesday: the statement above, 18,400 calls,
mean 1,960 ms, `shared_blks_read` mean 94,000. The *returned* row count for the slowest call: 26 payslips, 234 line rows.

Things people already said in the channel:
- "It only returns 26 payslips, it can't be the query." — HR lead
- "Postgres autovacuum ran at 08:50, maybe stats are stale?" — platform
- "Let's add a cache in front of it." — product

## The suspect PR

`feat(payroll): worker payslip history (v2)` — adds `ListWorkerPayslips` use case, a repository method
`IPayslipRepository.ListForWorkerAsync`, a v2 route, a fake for Application tests, and
`WorkerPayslipHistoryTests`. CI was green (922 → 925 tests; the OpenAPI document was re-blessed). Read it on the branch:

```
git -C C:\Users\Owner\Desktop\gitvg\atlas diff main...training/incidents/001-payslip-history-latency
```

## Your job

1. Write down, **before opening any answer**, what you think is happening and the cheapest command that
   would prove it. Then prove it (see "Reproduce" below).
2. Fix it as a PR-sized change. State what you are changing in the schema and how it gets to production
   without hurting the payroll that is running today.
3. Add a guard so the next endpoint like this cannot ship the same way. Say which test layer can and cannot
   catch this, and why the 925 green tests did not.
4. Draft the postmortem timeline + 3 action items.

**Reproduce (no prod needed):** start compose Postgres (`docker compose up -d`), set
`Database__Provider=postgres`, `dotnet run --project src/Atlas.Api -- migrate`, then generate volume with
SQL (`generate_series`) into `payslips`/`payslip_lines` for one org and run `EXPLAIN (ANALYZE, BUFFERS)` on
the statement above. If Docker is unavailable, reason from the migration files and write the plan you expect.

Sealed answer: `training/_answers/INC-001.md`
