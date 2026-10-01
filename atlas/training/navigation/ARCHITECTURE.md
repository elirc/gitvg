# Atlas: architecture reconstructed from the code (HEAD 4df694c)

Every claim has an evidence path. If you can't find the evidence, treat the claim as wrong. The course docs
(`docs/adr/`, `docs/concepts/`) are good but **written before and during the build**. Several of their claims
aren't true of HEAD (see `training/_answers/review.md` findings 1, 7, 15, 16).

## 1. System context
- **One ASP.NET Core process** (`src/Atlas.Api/Program.cs`) serving `/api/v1/*`, `/api/v2/payslips`, `/openapi/v1.json`,
  `/health/live|ready`. There's no frontend. Clients are an HR portal (assumed) and partners using bearer
  sessions or API keys (`Auth/BearerAuthenticationMiddleware.cs` resolves both).
- **One relational DB**: Postgres in dev (`docker-compose.yml`, `appsettings.Development.json`), SQLite
  (default!) otherwise (`appsettings.json`, `DependencyInjection.cs:24`). Tests use in-memory SQLite
  (`tests/Atlas.Api.Tests/Infrastructure/AtlasApiFactory.cs`).
- **Outbound:** partner webhooks over HTTP (`Infrastructure/Webhooks/HttpWebhookTransport.cs`, HMAC-signed by
  `WebhookSigner.cs`), and mock vendors *in-process*: PayGrid for payments (`Vendors/PayGrid/`) and LedgerPay for
  payroll calculation (`Vendors/LedgerPay/`). No real network vendors exist.
- **Background:** `OutboxDrainService` hosted in the same process (`Infrastructure/Outbox/`), registered unless
  the environment is `Testing` (`Composition/ServiceRegistration.cs`).

## 2. Components (hexagonal, and enforced)
`Domain ← Application ← Infrastructure / Api`, with `Contracts` as logic-free DTOs. Enforced by
`tests/Atlas.ArchitectureTests/DependencyRuleTests.cs` (NetArchTest). `Api` sees `Infrastructure` only in
`Composition/` (the comment in `ServiceRegistration.cs`, same test).

| Project | Holds | Look at |
|---|---|---|
| `Atlas.Domain` | aggregates + pure rules: `PayrollRun`, `Payslip`, `PayrollCalculator` (static, pure), `Money`, `CountryRulePacks` (plugins discovered by reflection), state machines as tables | `Payroll/`, `Countries/Packs/`, `Money/` |
| `Atlas.Application` | one class per use case (no interfaces, registered in `ServiceRegistration.cs`), ports in `Abstractions/` | `Payroll/PreparePayrollRun.cs` |
| `Atlas.Infrastructure` | EF `AtlasDbContext`, repositories, outbox, idempotency store, vendor ACLs, caching, metrics adapter | `DependencyInjection.cs` is the map |
| `Atlas.Api` | minimal-API endpoints, mapping (versioning lives here), middleware, errors → RFC 7807 | `Endpoints/`, `Mapping/`, `Errors/AtlasExceptionHandler.cs` |
| `Atlas.Contracts` | `V1/*`, `V2/PayslipV2Contracts.cs` | — |

## 3. Three request flows, file by file

**A. Prepare a payroll run** (`POST /api/v1/payroll/runs`)
1. `Program.cs` pipeline: `UseExceptionHandler` → `RequestTelemetryMiddleware` (correlation id + duration metric)
   → `BearerAuthenticationMiddleware` (fills the scoped `RequestContext`) → `IdempotencyMiddleware` (a key is
   honoured if present, **not mandatory** here: `IsMoneyMoving` only matches `/pay`, `/execute`).
2. `Endpoints/PayrollEndpoints.cs` `MapRuns` POST → `PreparePayrollRun.ExecuteAsync`.
3. `PreparePayrollRun`: `RequireRole(OrgAdmin)` → `IPayCycleRepository.FindInOrgAsync` → `PayCycle.PeriodFor` →
   natural-key probe `FindByNaturalKeyAsync` (returns an existing run untouched → 200) → vendor pinned via
   `VendorSelection.Resolve` over `IVendorAssignmentRepository` → `PayrollRun.Create` → `IPayrollVendorDirectory.Resolve`
   → **loop per worker**: `ListForWorkerAsync` (terms history), `IUnpaidLeaveCalendar` (a zero stub),
   `calculator.CalculateAsync` (`AtlasNativeCalculator` → `PayrollCalculator.Calculate`) → `Payslip.FromCalculation`
   → `audit.Append` → `runs.AddAsync` → `IUnitOfWork.CommitAsync` (`EfUnitOfWork` = `SaveChangesAsync`, one transaction).
4. Back in the endpoint: `ToDetailDto()` (`Mapping/PayrollMapping.cs`, totals folded in memory) → 201 or 200.
   Errors: `DomainRuleException` → 422 via `AtlasExceptionHandler`. The unique-index race → unmapped → 500.

**B. Execute a run and notify partners** (`POST /api/v1/payroll/runs/{id}/execute`)
1. `IdempotencyMiddleware`: the key is **mandatory** (400 without it). The request is fingerprinted, a stored
   response is replayed with `Idempotency-Replayed: true`, and 2xx responses are stored via
   `EfIdempotencyStore` (its own `DbContext`, after the use case has committed).
2. `ExecutePayrollRun`: `RequireRole(OrgAdmin)` → `FindInOrgAsync` (loads payslips + lines) → already Executed?
   return it (idempotent) → `run.Execute(now)` (state table `PayrollRunStateMachine`) → audit →
   `IEventSink.PublishAsync` = `OutboxEventSink` **stages an `OutboxMessage` in the same DbContext** →
   `CommitAsync` (state + audit + outbox row atomically).
3. Later: `OutboxDrainService` (5 s poll) → `OutboxRelay.DrainOnceAsync` (batch 100, due and undispatched, oldest
   first) → each `IEventDelivery`: `LoggingEventDelivery`, `WebhookEventDelivery` (active subscriptions → a
   `WebhookDelivery` row → `HttpWebhookTransport.SendAsync`, 10 s timeout, HMAC header) → `MarkDispatched`, or
   `MarkFailed` with backoff and a poison cap.

**C. Read a payslip, v1 vs v2** (`GET /api/v1/payslips/{id}` / `GET /api/v2/payslips/{id}`)
1. Both call the same `GetPayslip` (`RequireUser` only) → `PayslipRepository.FindInOrgAsync` (by id + org, Include lines).
2. v2: `PayslipV2Mapping.ToV2Dto` groups lines by `PayslipLineKind`. v1: `ToDto` **flattens v2** back to a
   Kind-tagged list (adapter, not fork) plus `ApiDeprecation.StampPayslipV1` headers (Deprecation, Sunset
   2027-07-15, Link successor).

## 4. Data model (payroll slice)
`pay_cycles (OrgId, Country, Frequency) unique` → `payroll_runs (PayCycleId, PeriodStart) unique` (natural key),
`(OrgId, CreatedAtUtc, Id)` keyset, `SelectedVendor` pinned → `payslips` (`RunId` indexed only, `WorkerId`,
`OrgId` denormalized, 3 owned `Money` pairs `*_amount numeric(14,2)` + `*_currency char(3)`) → `payslip_lines`
(shadow FK `PayslipId`, `Label`, `Kind`, `amount`, `currency`). `workers` + `employment_records (WorkerId, EffectiveFrom) unique`
(effective-dated terms, never updated in place). `outbox_messages (DispatchedAtUtc, NextAttemptAtUtc)`.
`idempotency_records (OrgId, Key) unique`. `audit_entries (OrgId, AtUtc, Id)`, `(SubjectType, SubjectId)`.
Evidence: `src/Atlas.Infrastructure/Persistence/Configurations/*.cs`, migrations `…/Migrations/*.cs` (last one:
`20260715222204_AddVendors`).

## 5. Test strategy
- Domain: pure unit and property tests (CsCheck: `MoneyPropertyTests`, `FxRateTablePropertyTests`), golden payroll numbers
  (`PayrollCalculatorGoldenTests`).
- Application: use cases over in-memory fakes (`tests/Atlas.Application.Tests/Fakes/`).
- Api: `WebApplicationFactory` over in-memory SQLite, with authz matrices (`*AuthzMatrixTests`), the OpenAPI drift gate,
  query-count guards (`ComplianceRosterQueryCountTests`).
- Architecture: `DependencyRuleTests`. Source-scan fitness: `AmbientTimeBanTests` (Domain only).
- **Not tested anywhere:** real Postgres, migrations, volume or plans, multi-replica behaviour, raw JSON shape.

## 6. Build and deploy
CI (`.github/workflows/ci.yml`): restore → `build -warnaserror` → `test` → `dotnet format --verify-no-changes`,
plus gitleaks and a NuGet vulnerability audit. **No artifact, no image, no deploy job.** Deploy is manual per
`docs/runbooks/deploy.md` (`dotnet run -- migrate`, then start the binary, then check `/health/ready`). On this Windows
machine `dotnet format --verify-no-changes` reports end-of-line errors for every file (CRLF checkout vs LF
`.editorconfig`). That's an environment artifact, not a code problem.
