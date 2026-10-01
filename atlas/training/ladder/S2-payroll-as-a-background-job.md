# S2 — 250,000 workers per org: payroll preparation as a durable background job (senior)

## Situation
M2 makes prepare O(1) in round-trips, but a 250k-worker org (Atlas's first enterprise EOR customer, 14
countries, LedgerPay for 6 of them) will never fit in a request. LedgerPay's calculation API (behind
`IPayrollCalculationVendor`, `src/Atlas.Infrastructure/Vendors/LedgerPay/`) allows **50 req/s**, and one call
takes ~180 ms p50 and 2 s p99. Around 1 in 5,000 calls fails transiently. HR must still see "Prepare → review →
approve → execute" with the same guarantees: one run per `(cycle, period)`, a **pinned vendor**
(`PayrollRun.SelectedVendor`), immutable payslips, and a run that's reviewed only when it's complete.

## Operating constraints
- Users keep working during preparation: hires, terms changes (`UpdateEmploymentTerms`) and leave approvals
  all continue. What does the run use, and as of when?
- Partial failure must be visible and resumable. Losing 3 hours of calculation because worker #201,344 failed
  isn't acceptable, and neither is a run that looks complete but is missing payslips.
- Idempotency end to end: retrying the HTTP request, a redelivered job message and a crashed worker process must
  never produce two payslips for one worker in one run.
- Observability: HR sees progress (x / N), and on-call sees throughput, error rate, vendor latency and stuck jobs.
- Rollout: first to one internal org, behind a flag, with the synchronous path still available for small orgs.

## Deliverable: a design doc (≤ 4 pages)
1. **State model.** New run states or a separate job entity (`Preparing` → `Draft`)? Update the state machine in
   `PayrollRunState.cs` and explain why `SubmitForReview` must be illegal until preparation completes.
2. **Work decomposition.** Chunk by worker id range or fixed-size batches? Where are chunk records stored, and how
   is a chunk claimed (lease with expiry)? How do you make the per-worker insert idempotent (a unique index
   `(RunId, WorkerId)` on `payslips` — does one exist today?)?
3. **Execution substrate.** Pick one and justify it: an outbox-driven in-process worker (reuse
   `OutboxDrainService`'s pattern), a dedicated ACA Job, Azure Service Bus + a worker app, or Durable Functions.
   Compare them on exactly-once effects, backpressure against LedgerPay's 50 req/s, DLQ, and what you already
   operate.
4. **Consistency snapshot.** Terms and leave "as of" what? Period end (as today, `EmploymentTerms.Resolve(history,
   period.End)`) is correct for terms, but a leave approval that lands mid-preparation could make chunk 1 and
   chunk 40 disagree. Define the snapshot rule.
5. **Failure handling.** Retries with jitter, per-vendor circuit breaker, poison worker → run marked
   `PreparedWithErrors`, a re-prepare-only-failed-workers operation, and what HR sees.
6. **Backpressure.** A token bucket for LedgerPay shared across worker replicas (where does the bucket live?).
7. **Observability.** Metrics (per-chunk duration, vendor latency histogram, errors by class), a progress endpoint
   `GET /api/v2/payroll/runs/{id}/progress`, and alerts (no progress in 10 min, error rate > 1%).
8. **Rollout and back-out.** Feature flag per org, a shadow mode (compute async, compare to sync for a mid-size
   org, reuse the S12 `ShadowComparePayrollRun` idea), and the kill switch.

## Explain before touching
- Where exactly does the current design rely on "one transaction = one run"? List the code (hint:
  `PreparePayrollRun`, `PayrollRun.AddPayslip`, `ToDetailDto` totals, `ReportQueries` filtering `Executed` only).
- Which existing Atlas pieces can you reuse unchanged (outbox, idempotency middleware, vendor directory,
  natural key)? Which one is the trap?
- What's the *first* PR, and why is it small?

Sealed rubric + reference design: `training/_answers/S2.md`
