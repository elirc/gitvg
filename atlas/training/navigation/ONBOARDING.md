# Before your first production change to Atlas (1 page)

1. **Money is `Money`, never `decimal` in the open, never `double`.** Amounts cross layers only as
   `Atlas.Domain.Money.Money`. Rounding and allocation rules are in `Money.cs` and `PayrollCalculator.PeriodShareOf`
   (largest remainder, so 12 slices sum to the annual amount exactly). If your change adds arithmetic on amounts,
   it needs a property test next to `MoneyPropertyTests`.
2. **Time comes from `TimeProvider`.** It's registered once in `ServiceRegistration.cs`. The Domain is scanned for
   ambient time (`AmbientTimeBanTests`), but **Application isn't** (`GetEmploymentCostReport` still reads
   `DateTime.UtcNow`). Don't add a second one.
3. **Every org-owned read is `FindInOrgAsync` / org-filtered.** Cross-org means 404, never 403 (ADR-0003). Add
   your endpoint's rows to the relevant `*AuthzMatrixTests`, *including the deny rows*. Roles matter:
   payroll reads currently only check `RequireUser()`.
4. **Payroll is effective-dated and pinned.** Terms resolve as of `period.End` (`EmploymentTerms.Resolve`). The vendor
   is pinned on the run at creation (`PayrollRun.SelectedVendor`). Payslips are immutable (`PayslipImmutabilityTests`).
   "Fixing" a payslip means following `docs/runbooks/payroll-correction.md`, not an UPDATE.
5. **State changes are named verbs**, legal only per the state table (`PayrollRunStateMachine`,
   `EngagementTransitions`, `ApprovalTransitions`). Adding a transition means adding a row *and* a test row.
6. **Anything that leaves the system goes through the outbox.** Call `IEventSink.PublishAsync` *before*
   `CommitAsync` in the same use case (it stages a row). Never call a webhook, vendor or email directly from a
   use case.
7. **v1 is frozen.** You may *add* fields. You may not remove, rename, restructure, or change null-vs-absent. A
   breaking shape gets a new version in `Atlas.Api/Mapping` (ADR-0015). The OpenAPI drift test catches schema
   changes, not serializer behaviour. INC-002 shows the gap.
8. **Schema changes are migrations** (`dotnet ef migrations add … --project src/Atlas.Infrastructure
   --startup-project src/Atlas.Api --output-dir Persistence/Migrations`, via the local tool in `dotnet-tools.json`).
   Tests never run them (SQLite `EnsureCreated`). Make them additive, and build indexes online. INC-004 shows why.
9. **Know what's fake.** PayGrid and LedgerPay are in-process mocks. `NoUnpaidLeaveCalendar` returns zero.
   `CachingFxRates` is unregistered. `FxRateTable` is a static table. "NOTES.md" doesn't exist.
10. **Run it:** `dotnet build -warnaserror` (~4 min cold on this laptop), `dotnet test` (922 tests, ~1–2 min),
    `ATLAS_UPDATE_OPENAPI=1 dotnet test` to bless an intentional contract change, `docker compose up -d` +
    `Database__Provider=postgres` + `dotnet run --project src/Atlas.Api -- migrate seed` for a real DB.
