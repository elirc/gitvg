# J2 — Make approved unpaid leave actually reduce pay (junior, upper end)

## Context
`PreparePayrollRun` asks `IUnpaidLeaveCalendar.ApprovedUnpaidDaysAsync(workerId, periodStart, periodEnd)` for
every worker, and `PayrollCalculator` turns unpaid days into an `UnpaidLeave` payslip line (annual ÷ 260 per
day). But the registered adapter is `NoUnpaidLeaveCalendar` (`src/Atlas.Infrastructure/Payroll/`), which
returns **0 for everyone**, and has done since S07. Leave requests live in `leave_requests`
(`src/Atlas.Domain/Leave/LeaveRequest.cs`), but a request has no notion of *paid* vs *unpaid*.

## Ticket
> **ATLAS-230 (bug, customer-reported)** Kestrel Logistics approved 3 days of unpaid leave for a DEU employee
> (14–16 April). The April payslip paid the full month. Payroll must deduct approved unpaid leave that falls
> inside the pay period. Existing leave requests are paid leave.

## Constraints
- Additive only: existing leave requests and v1 clients keep working (a new request field needs a default).
- Only **Approved** requests count. Submitted, Denied and Cancelled ones don't.
- A request that **crosses the period boundary** (28 Apr–5 May) contributes only the weekdays inside the
  period. `LeaveRequest.WorkingDays` is for the whole request, so you can't just use it.
- `PayrollCalculator` and the Domain rule packs don't change. This is an adapter + leave-model change.
- Performance is **out of scope** here (see M2), but don't make it worse than one query per worker.

## Definition of done
- `LeaveRequest` carries a kind (e.g. `LeaveKind.Paid | Unpaid`, default `Paid`). The submit contract
  accepts it optionally. There's a Postgres migration with a default for existing rows.
- `EfUnpaidLeaveCalendar` (Infrastructure) replaces `NoUnpaidLeaveCalendar` in `DependencyInjection.cs`, and
  `NoUnpaidLeaveCalendar` is deleted.
- Tests: an adapter test over SQLite covering approved-inside, approved-straddling, denied and cancelled.
  The existing `PayrollCalculatorGoldenTests` stay green. An Api walk: submit and approve 3 unpaid days,
  prepare April, and the payslip has an `UnpaidLeave` line of 3 × (60,000 ÷ 260) = 692.31 EUR.
- The `IUnpaidLeaveCalendar` comments that point at a non-existent NOTES.md are corrected.

## Explain before touching
1. Which layers change, and which must *not* (use `tests/Atlas.ArchitectureTests` to justify)?
2. What's the migration, exactly? Is it safe to apply while 1.x is serving traffic (`docs/runbooks/deploy.md`
   expand/contract)? What default do existing rows get, and why is that the *honest* default?
3. Weekday counting: who owns "weekdays between two dates"? Look for existing logic behind
   `LeaveRequest.WorkingDays` before writing a second copy.
4. What happens to payslips **already prepared or executed** for April? (Payslips are immutable —
   `PayslipImmutabilityTests`. Read `docs/runbooks/payroll-correction.md`.) Does this ticket fix Kestrel's
   April, or only May onwards? Who needs to be told?
5. Which test proves "denied leave never deducts"? Which proves the straddle case? Write their names first.

<details><summary>Hints</summary>

- `ILeaveRequestRepository.ListApprovedForWorkerAsync` exists (S06, for balances) and is served by
  `IX_leave_requests_WorkerId_Status`.
- Overlap: `max(from, periodStart)`..`min(to, periodEnd)`, then count weekdays in that window.
- Deleting the stub is part of the fix: a zero-returning fallback left registered is how this shipped.
</details>

Sealed answer: `training/_answers/J2.md`
