# Change request: off-cycle bonus payments

> **From:** Head of Payroll Ops · **Customer:** Kestrel Logistics (DEU + PHL)
> "Kestrel wants to pay a one-off retention bonus (€1,500 gross, DEU only, 340 workers) on 15 June, outside the
> monthly cycle. It must show as its own payslip with the right DEU deductions, be reviewed and approved like a
> normal run, fire the same `payroll.run.executed` webhook to their accounting partner, and appear in the June
> employment-cost report. Next quarter PHL wants the same thing (13th-month pay)."

## Before any agent writes code, you write down (≤ 1 page)
1. **Where it belongs.** Is an off-cycle bonus a new `PayFrequency`, a new kind of `PayrollRun`, a new
   aggregate, or a line type on the next monthly run? Name the files and modules you'd touch. Name the ones you
   must **not** touch, and why (`PayrollCalculator` purity, rule packs, `ArchitectureTests`).
2. **Natural key.** Today a run is unique on `(PayCycleId, PeriodStart)`. What's an off-cycle run's identity, so
   that "prepare" stays idempotent and doesn't collide with June's monthly run?
3. **Calculation.** Deductions on a bonus aren't a 12th of an annual figure (`PeriodShareOf`). What input does
   the calculator need? Is this a new method on `ICountryRulePack`? What happens for LedgerPay-pinned countries
   (`IPayrollCalculationVendor`)?
4. **Data changes.** List the migrations. Classify each one as additive or contract (INC-004).
5. **API and contracts.** New endpoint(s), v1 or v2? Does `PayrollRunDto` change? Is the change additive?
   What does an existing partner that reads `periodStart`/`periodEnd` see for a one-day run?
6. **Reports and events.** How does `EmploymentCostByCountryMonthAsync` pick it up? Does the webhook payload need a
   `runKind`? What does that mean for partners' parsers?
7. **Tests.** Name the 5 tests you'd write first (unit, golden, Api, authz row, contract golden).

Then, and only then, hand the spec to an agent (see `training/agentic/WORKFLOW.md`).

Reference placement: `training/_answers/change-request.md`
