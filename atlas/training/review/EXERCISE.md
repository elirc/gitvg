# Blind review — Atlas @ main (60 minutes)

You're the new senior on the Atlas team. The course is "done" (v1.0.0, 922 green tests, CI with gitleaks
and a vulnerable-package audit). Your manager wants a production-readiness review **before the first
enterprise customer goes live on Azure** with 10k–25k workers per org.

## Rules
- 60 minutes, timer on. Read code, not the course narrative. **Don't open** `FLAW-LEDGER.local.md`,
  `docs/sprints/flaw-ledger.md`, `docs/sprints/sprint-*.md`, `docs/postmortems/` or `docs/security/sprint-13-audit.md`
  first. They describe *other*, already-fixed flaws and will anchor you on the wrong things.
- Findings the ledger already harvested (FX `double`, `DateTime.Now`, `PayInvoice` double-pay, publish-before-commit,
  `GetWorker` IDOR) **don't count**. They're fixed. Checking that they're fixed is fine.
- Each finding: **severity** (Critical/High/Medium/Low), **evidence** (`path:line`), **why it matters in
  production** (who's hurt, how, how often), and **the smallest fix**.
- Mark any finding you think is an "old-AI-generated smell": docs or comments claiming what the code doesn't
  do, a stub or fallback that ships silently, dead code presented as design.

## Where to look (suggested route, ~10 min each)
1. **Composition and config:** `src/Atlas.Api/Program.cs`, `Composition/*`, `src/Atlas.Infrastructure/DependencyInjection.cs`,
   `appsettings*.json`. Ask what happens on a misconfigured deploy.
2. **The payroll hot path:** `src/Atlas.Application/Payroll/PreparePayrollRun.cs`, `ExecutePayrollRun.cs`,
   `PayrollRepositories.cs`, `PayrollConfigurations.cs`. Ask what happens at 25k workers, and whether all the
   inputs are real.
3. **Reads at scale:** `ReportQueries.cs`, the payroll read use cases, and the indexes in `Persistence/Configurations`.
4. **Contract safety:** `Atlas.Contracts/V1|V2`, `PayslipV2Mapping.cs`, `ApiDeprecation.cs`,
   `PayslipVersioningTests.cs`, `OpenApiDriftTests.cs`. Ask what exactly the tests pin.
5. **Operability:** `Observability/RequestTelemetryMiddleware.cs`, `LoggingMetrics.cs`, `AtlasReadinessProbe.cs`,
   `Outbox/*`, `docs/runbooks/deploy.md`. Ask whether the signals tell the truth, and what changes with 3 replicas.
6. **Authorization of reads:** compare `RequireUser()` and `RequireRole(...)` across `src/Atlas.Application`.

## Output
A table: `# | severity | finding | evidence | production impact | smallest fix | AI-smell?`. Aim for 12+ findings.
Then fill in `COMPARE.md` against `training/_answers/review.md`.
