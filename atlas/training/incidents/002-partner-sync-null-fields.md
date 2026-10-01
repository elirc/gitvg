# INC-002 — Partners say draft payroll runs are showing up as "posted"

**Branch:** `training/incidents/002-partner-sync-null-fields` (base: `main` @ 4df694c)
**Severity (as paged):** SEV2 (partner-facing, money-adjacent) · **Your role:** API owner on call

## What came in

No alert fired. Two partner tickets arrived within 3 hours of Tuesday's 1.2 release:

> **Brightbooks (accounting integration, TypeScript, polls `GET /api/v1/payroll/runs` every 15 min):**
> "Since ~14:00 UTC every one of your runs imports into our ledger as *posted*, including runs your customers
> say are still Draft or InReview. Journal entries were created for 3 customers' April payroll before
> approval. Our code hasn't been deployed since June. Posted date shows as 'Invalid Date'."

> **Hanse HR Tools (Python, nightly reconciliation of `GET /api/v1/payroll/runs/{id}`):**
> "Our nightly job crashed at 02:00 with `KeyError: 'totalGross'` on a run for an org with no workers yet.
> It has run cleanly for 5 months."

Atlas side, the same window:

```
14:02 deploy atlas-api 1.2.0 (sha 3be9…) — 2/2 replicas healthy, /health/ready ok
14:00–17:00 http.server.request.duration{status=5xx} = 0      (see also ladder M4 on how far to trust that)
14:00–17:00 GET /api/v1/payroll/runs  — 1,912 requests, all 200, p95 38 ms
webhook deliveries (payroll.run.executed): 14 in window — all for runs that really were executed
```

Brightbooks sent one of their request/response captures from Monday and one from Wednesday for the same run
(the same Draft run, list endpoint, fields trimmed to the relevant object):

```
Monday:    {"id":"5f0c…","payCycleId":"a91d…","periodStart":"2026-04-01","periodEnd":"2026-04-30",
            "state":"Draft","selectedVendor":"AtlasNative","createdAtUtc":"2026-04-24T08:11:02+00:00",
            "executedAtUtc":null}
Wednesday: {"id":"5f0c…","payCycleId":"a91d…","periodStart":"2026-04-01","periodEnd":"2026-04-30",
            "state":"Draft","selectedVendor":"AtlasNative","createdAtUtc":"2026-04-24T08:11:02+00:00"}
```

## What shipped in 1.2 (three PRs)

1. `perf(api): trim null fields from API responses` (touches `ServiceRegistration.cs`)
2. `chore(deps): Npgsql.EntityFrameworkCore.PostgreSQL 10.0.3 → 10.0.4` (hypothetical, not on the branch)
3. `docs: runbook wording for webhook replay` (hypothetical, not on the branch)

Only PR 1 is on the incident branch. CI for 1.2 was **fully green: 922/922 tests, OpenAPI drift test passed
with no spec change**.

```
git -C C:\Users\Owner\Desktop\gitvg\atlas diff main...training/incidents/002-partner-sync-null-fields
```

## Your job

1. Explain the mechanism in the partners' code *and* in ours, and the exact contract rule that was broken.
   "They should have handled it" isn't allowed as an answer. Say why it's still our incident.
2. Decide: roll back, roll forward, or both? What do you tell Brightbooks about the journal entries?
3. Why did the OpenAPI drift test **and** `PayslipVersioningTests` both stay green? Name the test that would
   have gone red and write it.
4. List every v1 response field in Atlas that this change affects (hint: grep for `?` in
   `src/Atlas.Contracts/V1`). Which of them matter for money?
5. Postmortem: impact, trigger, detection gap, 3 action items.

Sealed answer: `training/_answers/INC-002.md`
