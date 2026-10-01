# Change request (off-cycle bonus) — reference placement

## Where it belongs
A **`PayrollRun` with a `RunKind`** (`Regular | OffCycle`) plus an **off-cycle input** (the bonus amount per
worker, or a flat amount plus a worker selection). It isn't a new `PayFrequency` (cycles are schedules, one per
org, country and cadence, with a unique index) and it isn't a line on the June monthly run (the customer
wants its own payslip, review and webhook). Reusing `PayrollRun` keeps the state machine, approval, execute,
idempotency, outbox event and reports for free. That's the payoff of the existing design.

Touch: `Atlas.Domain/Payroll/PayrollRun.cs` (`Kind`, a `CreateOffCycle` factory), a new
`Atlas.Domain/Payroll/OffCyclePay.cs` input, the calculator (a new **pure** entry point
`PayrollCalculator.CalculateOneOff(...)`), `ICountryRulePack` (a new member for one-off deductions with a
default implementation, so data-driven packs keep working: the S11 open-closed story), a new
`Atlas.Application/Payroll/PrepareOffCycleRun.cs`, `PayrollEndpoints` or a v2 endpoint,
`PayrollConfigurations.cs`, one migration, and tests. Don't touch `PreparePayrollRun`'s monthly path, the
`PeriodShareOf` allocation, or the existing goldens.

## Identity
`(PayCycleId, PeriodStart)` would collide with June. Use a nullable `OffCycleKey` (a client-supplied reference,
e.g. `"2026-06-retention"`) and make the unique index `(PayCycleId, PeriodStart, Kind, OffCycleKey)`. Postgres
treats NULLs as distinct, so use a filtered unique index per kind, or `NULLS NOT DISTINCT` (PG15+). On SQL
Server, use a filtered index. This is the subtle part, so write the test that proves two different off-cycle
keys in the same month both succeed and the same key twice returns the existing run.

## Calculation and vendors
Bonus deductions per DEU rules (tax class-dependent withholding in reality; in Atlas's simplified packs, the
same rates on the bonus as assessable base, with contribution ceilings ignored, and **say so**). LedgerPay: if the
pinned vendor doesn't support one-offs, prepare fails loudly with a 422 (`UnmappedVendorLineException`-style)
rather than guessing. Vendor capability becomes part of the vendor port.

## Migrations (all additive)
`payroll_runs.Kind` (default `'Regular'`), `payroll_runs.OffCycleKey` (nullable), and a replaced unique index.
**Careful:** replacing the unique index is a two-step in production. Create the new index concurrently first,
then drop the old one in the next release (contract), or the old binary loses its race guarantee in between.

## API and contracts
`POST /api/v2/payroll/off-cycle-runs` (new resource, new version, no v1 growth). `PayrollRunDto` gains
`kind`, which is additive in v1 lists. But: a partner that assumes one run per period will now see two June
runs. That's a *semantic* compatibility issue, not a schema one. Announce it via webhook/email, and consider
listing off-cycle runs in v1 only if requested (`?kind=`). The webhook payload gains `runKind` (additive
field in `data`).

## Reports
The cost report filters by `PeriodStart` in the month and `Executed`, so an off-cycle run dated 15 June is
included automatically. Decide whether `PeriodStart = PeriodEnd = 2026-06-15` or the month bounds, and
document it (it affects M1's index and partners' period logic).

## First 5 tests
1. Golden: DEU €1,500 bonus → exact deductions (Domain).
2. Idempotency: same off-cycle key twice → one run. Different keys → two runs, and neither collides with June regular.
3. Api walk: prepare → submit → approve → execute (`Idempotency-Key`) → the outbox row has `runKind: "OffCycle"`.
4. Authz rows: OrgAdmin 201, anonymous 401, cross-org cycle 404.
5. A contract golden for the v1 run list with a regular and an off-cycle run (M3's harness).
