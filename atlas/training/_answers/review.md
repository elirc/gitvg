# Blind review — sealed model answer (Atlas @ 4df694c)

Ranked by production severity. Every finding was checked against the committed code. Paths are relative to the
repo root, and line numbers are from HEAD 4df694c. **[AI-smell]** marks a pattern typical of old AI-generated code:
docs or comments that claim more than the code does, stubs that ship silently, and fallbacks that hide
misconfiguration.

The five ledgered flaws (FX `double`, `DateTime.Now`, `PayInvoice` double-pay, publish-before-commit,
`GetWorker` IDOR) are **excluded**. They're harvested and fixed. If you listed one of them as open, check
whether you read the current code or the course narrative.

## Critical / High

1. **Approved unpaid leave is never deducted from pay. The stub shipped in v1.0.0.** [AI-smell]
   `src/Atlas.Infrastructure/DependencyInjection.cs:105` registers `Payroll.NoUnpaidLeaveCalendar`, which
   returns `0` for everyone (`src/Atlas.Infrastructure/Payroll/NoUnpaidLeaveCalendar.cs`). Leave requests are
   fully built (S06: approve and deny, `IX_leave_requests_WorkerId_Status`), and `PayrollCalculator` supports
   unpaid-day deductions, but nothing connects them. Worse, `LeaveRequest` has **no paid/unpaid
   distinction at all** (`src/Atlas.Domain/Leave/LeaveRequest.cs`, and a grep for "Unpaid" in `Atlas.Domain/Leave`
   finds nothing), so the leave model can't answer payroll's question even if an adapter existed. Both files say "until S06 is wired … see NOTES.md". There's
   no NOTES.md, and S06–S15 shipped without wiring it.
   *Production:* every approved unpaid day is paid in full, silently and in every country. The fix is an
   overpayment recovery, which is a legal and HR process, not a hotfix. (Ladder J2.)

2. **"Active worker" never ends, so terminated people keep getting paid.**
   `WorkerRepository.ListActiveInCountryAsync` is `HiredOn <= asOf` only
   (`src/Atlas.Infrastructure/Persistence/Repositories/WorkforceRepositories.cs:43-49`). The comment in
   `PreparePayrollRun.cs` promises it "tightens to engagement Active on the period" once S05 is integrated,
   and that never happened. There's no termination or end date anywhere in `Worker`. *Production:* payroll for
   leavers until someone deletes rows by hand.

3. **A misconfigured production deploy silently runs on a container-local SQLite file.** [AI-smell: fallback that hides misconfig]
   `src/Atlas.Api/appsettings.json` sets `Database:Provider = "sqlite"`, and `DependencyInjection.cs:24-26`
   falls back to `sqlite` / `Data Source=atlas.dev.db` when nothing is set. `StartupTasks.cs:31-37` runs
   `EnsureCreated` for any non-Npgsql provider, so `migrate` *succeeds*. `StartupSelfCheck` only calls
   `CanConnectAsync`, which SQLite always passes because it creates the file.
   *Production:* forget one env var on Azure Container Apps and every replica writes to its own ephemeral
   disk. Data "disappears" on restart, and replicas disagree. Every guard reports green. Fail closed: no
   default provider outside Development. (Ladder S1.)

4. **Payroll preparation is one synchronous HTTP request doing 2N+ queries and one giant transaction.**
   `src/Atlas.Application/Payroll/PreparePayrollRun.cs:96-134` loops over every active worker, runs
   `records.ListForWorkerAsync` per worker (N queries) and, once J2 is fixed, `leave.ApprovedUnpaidDaysAsync`
   per worker (N more), then commits all payslips and lines in one `SaveChanges`. For 10k workers that's
   ~20k round-trips plus ~90k inserts inside a request that a gateway will time out.
   *Production:* 504 for the caller, the work continues server-side, and the retry hits the unique
   `(PayCycleId, PeriodStart)` index (next finding). (Ladder M2, S2.)

5. **A concurrent double-prepare becomes a 500, not the documented idempotent 200.**
   The comment at `PreparePayrollRun.cs` says "the unique index is the real guarantee under a race". It is, but
   the losing request's `DbUpdateException` isn't mapped by `AtlasExceptionHandler`
   (`src/Atlas.Api/Errors/AtlasExceptionHandler.cs`, the `_ =>` arm returns false, so it's a 500). No test
   covers the race. *Production:* an HR double-click during a slow prepare pages on-call with a 500 that is
   actually correct behaviour.

6. **Request-duration metrics record the wrong status for every thrown error.**
   `Program.cs:10-15` puts `UseExceptionHandler` *outside* `RequestTelemetryMiddleware`. A 404, 422 or 500
   thrown by a use case propagates through the telemetry `finally`
   (`src/Atlas.Api/Observability/RequestTelemetryMiddleware.cs:41-53`) while `Response.StatusCode` is still
   200. The exception handler sets the real status afterwards. So `status=500` is essentially never
   recorded, and an error-rate alert built on this metric can't fire.
   Related: the exception handler's own error log line is written outside the correlation `BeginScope`, and
   the handler clears the response (headers included) before writing the problem, so **`X-Correlation-Id` is
   missing on error responses**. That contradicts the comment at `Program.cs:13` ("every log line — including …
   a 500 from the exception handler — carries the same correlation id").
   **Verified 2026-09-23 with a throwaway spike test** (not committed) that swapped a capturing `IMetrics` into
   `AtlasApiFactory`. An anonymous `GET /api/v1/payslips/{id}` returned HTTP **401**, the metric recorded
   `status=200`, and the response had **no** `X-Correlation-Id`. [AI-smell: a comment that claims a property
   nobody tested]

7. **The "byte-for-byte" v1 contract proof isn't byte-for-byte, and it's circular.** [AI-smell]
   `tests/Atlas.Api.Tests/PayslipVersioningTests.cs` deserializes both responses into DTOs, which is tolerant:
   missing, extra or renamed-by-case fields all pass. It then compares v1 against *v2 flattened by the same
   mapping code under test*. There's no recorded golden. The header comment admits "a recorded-golden
   byte-for-byte variant can be added once the suite runs — see NOTES.md". Yet
   `PayrollEndpoints.cs` ("byte-for-byte, proven by PayslipVersioningTests") and
   `docs/concepts/contract-evolution.md` ("proven, not asserted") claim it's done. `OpenApiDriftTests` pins the
   *schema*, not serializer behaviour. *Production:* a global serializer change can break every v1
   integrator with CI green. (INC-002 and ladder M3 are built on this gap.)

8. **Payroll reads have no role check. Any org member can read every salary.**
   `GetPayslip.cs:15`, `GetPayrollRun.cs:12`, `ListPayrollRuns.cs:20` and `ListPayCycles.cs:14` use `RequireUser()`
   only, while engagements, expenses and reports all use `RequireRole(OrgAdmin, HrManager)`.
   `PayrollAuthzMatrixTests` has no Employee or Contractor rows. It's latent today only because the sole
   membership factory call is `RegisterOrg.cs:53` (`Role.OrgAdmin`). The README says five personas "exist as
   authorization scopes on the API", but there's no invite flow. *Production:* the day an Employee membership
   exists, every employee can read every colleague's payslip.

## Medium

9. **Missing indexes for the payroll read paths at scale.** `payslips` has only `IX_payslips_RunId`
   (`PayrollConfigurations.cs:110`). `ReportQueries.EmploymentCostByCountryMonthAsync`
   (`ReportQueries.cs:60-75`) filters `payslips` by `OrgId` + `PeriodStart` and then folds every row in memory.
   At 1M+ payslips that's a scan per report request. (Ladder M1.)

10. **Detail and transition endpoints load every payslip line to do nothing with them.**
    `PayrollRunRepository.FindInOrgAsync` (`PayrollRepositories.cs:41`) does
    `Include(Payslips).ThenInclude(Lines)`. It's used by `GetPayrollRun` (the DTO only needs payslip summaries)
    and by `ExecutePayrollRun` / `PayrollTransitions` (which only flip `State`). For a 10k-worker run that
    materializes ~90k line rows through a single-query JOIN to approve a run. Same pattern in
    `FindByNaturalKeyAsync:47`.

11. **The outbox dispatcher assumes one replica.** `OutboxDrainService` runs in every API process
    (`ServiceRegistration.cs` adds it outside Testing). `OutboxRelay.DrainOnceAsync` selects due rows with no
    lease or row lock (`FOR UPDATE SKIP LOCKED` / claim column). With two or more replicas, every replica
    delivers the same batch, so webhook duplicates become *systematic* rather than rare. At-least-once allows
    duplicates, but partners will see 2–3× on every event. ADR-0011 names "multi-node" as a migration trigger,
    and the deploy runbook never mentions it.

12. **Per-process state that breaks under scale-out.** `InMemoryLoginThrottle` (a singleton,
    `DependencyInjection.cs`, "the failure counters ARE process state") gives N replicas N× the brute-force
    budget. The `IMemoryCache` reference cache is per replica too, which is fine for reference data and
    should be written down.

13. **Unbounded tables with no retention.** `outbox_messages` rows are marked dispatched and never deleted.
    `idempotency_records` never expire, and they store full response bodies (the middleware buffers the whole
    response into a `MemoryStream`). The readiness probe runs three `COUNT`/`ORDER BY` queries over
    `outbox_messages` on *every* probe (`AtlasReadinessProbe.cs`). Container Apps probes every few seconds per
    replica.

14. **Metric has no route dimension.** `http.server.request.duration` is tagged `method` + `status` only
    (`RequestTelemetryMiddleware.cs:46-54`). "Which endpoint is slow?" can't be answered from metrics, only by
    grepping logs. There are no payroll-specific metrics at all (prepare duration, payslips per run, vendor
    latency), although payroll is the product. (Ladder M4.)

15. **Dead cache code presented as a load-bearing design.** [AI-smell] `CachingFxRates`
    (`src/Atlas.Infrastructure/Caching/CachingFxRates.cs`) isn't registered anywhere (grep for `CachingFxRates`
    finds only its own file). Its comment says wiring is "handed to the S12 FX swap (NOTES.md)", but S12
    never replaced the FX table and NOTES.md doesn't exist. Its key also includes the *amount*, so it
    memoizes conversions, not rates. The hit rate would be near zero and memory would be unbounded within the
    TTL.

16. **Dangling references to a file that doesn't exist.** [AI-smell] 10+ source comments say "see NOTES.md" or
    "meta/NOTES.md" (`IUnpaidLeaveCalendar.cs:13`, `ReportingServiceRegistration.cs:8`,
    `ILeaveRequestRepository.cs:8`, `OnboardingChecklistTemplate.cs:17`, …). None exists in the repo. Newcomers
    will assume the deferral decisions are recorded somewhere.

17. **Money is sent to clients as a JSON number.** `MoneyDto(decimal Amount, string Currency)` is serialized
    as a JSON number. JavaScript clients parse it as IEEE-754 double. That's fine for display, but a partner
    who *sums* payslip amounts in JS reintroduces exactly the drift flaw #1 fixed server-side. Consider a
    string amount for v3 (ladder M3).

17b. **Webhook delivery is serial and head-of-line blocking across tenants.** `OutboxRelay.DrainOnceAsync`
    awaits each message in turn, and `WebhookEventDelivery.DeliverAsync` awaits each subscription in turn, each
    with a 10 s timeout (`HttpWebhookTransport.cs:15`). One org's slow or blackholed endpoint costs up to 10 s *per
    event*, so a 100-event batch can stall **every** org's webhooks for ~16 min on payroll day. A failed partner
    is recorded rather than retried (by design, ADR-0011), but slowness isn't isolated. Fixes: bounded
    parallelism per batch, per-subscription circuit breaking, or a per-endpoint delivery queue.

## Low / maintainability

18. **The CI format gate and warnings-as-errors exist, but there's no deploy job, image build or IaC.**
    `docs/runbooks/deploy.md` describes `dotnet run -- migrate` against production from a laptop. There's no
    artifact, no rollback target and no image digest. Senior gap. (Ladder S1.)
19. **Dev credentials are committed** in `src/Atlas.Api/appsettings.Development.json`,
    `DesignTimeDbContextFactory.cs` and `docker-compose.yml` (local compose only, low risk). Worth a note
    because the same pattern tends to get copied into an Azure config.
20. **`GetEmploymentCostReport` validates the year against `DateTime.UtcNow`** (`GetEmploymentCostReport.cs`),
    the ambient clock, in an Application use case. `AmbientTimeBanTests` only scans `Atlas.Domain`, so the ban
    has a gap one layer up.
21. **The seams depend on emission order.** v1's flatten is only byte-identical because every calculator emits
    lines grouped EE → unpaid → ER (`PayslipV2Mapping.cs`, ⚠️ comment). That's a tripwire comment, not a test
    over a line-interleaving vendor. A property-style test with a fake vendor that interleaves kinds would pin it.
22. **Totals are folded in memory "because SQLite".** It's a legitimate constraint for tests, but it has leaked
    into the production read design (`PayrollConfigurations.cs` GOTCHA comments, `ReportQueries` fold). On
    Postgres or SQL Server, `SUM(numeric)` is exact. The test provider is dictating the production query shape.
    Worth an ADR, not a silent convention.

## Genuinely strong (say so in a real review)

The hexagon, enforced by `tests/Atlas.ArchitectureTests/DependencyRuleTests.cs`. The effective-dated terms and
pinned vendor on the run (`PayrollRun.SelectedVendor`). The outbox and its honest failure-mode comments. The
closed `PaymentResult` taxonomy. RFC 7807 everywhere. The OpenAPI drift gate. `ComplianceRosterQueryCountTests`
(an N+1 guard that actually exists). The readiness-vs-liveness reasoning in ADR-0018. Strong code is what hides
the gaps above. That's the ledger's own lesson, now applied to the post-course state.
