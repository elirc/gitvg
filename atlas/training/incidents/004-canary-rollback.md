# INC-004 — The canary was healthy, the old revision broke, and "rollback" made it worse

**Branch:** `training/incidents/004-canary-rollback` (base: `main` @ 4df694c)
**Severity (as paged):** SEV1 (payroll preparation down on a cut-off day) · **Your role:** incident commander

## Deployment setup (as it exists in this fictional production)

Azure Container Apps in **multiple-revision mode**. The release pipeline:
(1) runs `Atlas.Api migrate` as a Container Apps **Job** against the production database,
(2) creates the new revision with **10%** traffic, (3) waits 30 min on error-rate and p95 gates,
(4) shifts to 100%. "Rollback" in the runbook means *shift traffic back to the previous revision*.

## Timeline as the channel saw it (UTC)

```
10:58  release 1.5 (sha c41a…) started — changelog: "payslip v2 docs, chore(db) column naming, deps"
11:01  job atlas-migrate-1-5 Succeeded (Applying migration '2026…_SnakeCasePayslipLineColumns')
11:02  revision atlas-api--r43 created, traffic r42=90% r43=10%
11:03  [alert] 5xx rate > 5%  (r42)                                    FIRING
11:04  HR at Kestrel: "Prepare payroll fails with 'Something went wrong'. Cut-off is 14:00."
11:09  IC decision: canary looks bad → ROLLBACK: traffic r42=100% r43=0%
11:10  [alert] 5xx rate > 40%                                          FIRING
11:14  someone: "r43 had zero errors while it was live?"  → traffic r43=100%
11:15  5xx rate back to 0.3%. Nobody is sure why. Pipeline shows release 1.5 as "rolled back".
```

Per-revision errors from the Container Apps ingress logs (not the app metric), 11:02–11:09:

| revision | share | requests | 5xx | top 5xx route templates |
|---|---|---|---|---|
| r42 (1.4, previous) | 90% | 8,120 | 611 | `POST /payroll/runs`, `GET /payslips/{id}`, `GET /payroll/runs/{id}`, `GET /v2/payslips/{id}` |
| r43 (1.5, new) | 10% | 897 | 0 | — |

r42 exception, repeated:

```
fail: Microsoft.EntityFrameworkCore.Database.Command[20102]
      Failed executing DbCommand (4ms) … SELECT p."Id", …, p0."Id", p0."Kind", p0."Label", p0.amount, p0.currency, …
Npgsql.PostgresException (0x80004005): 42703: column p0.Label does not exist
   POSITION: 214
```

and on prepare: `42703: column "Kind" of relation "payslip_lines" does not exist` inside `SaveChanges`.

## The suspect PR

`chore(db): snake_case payslip_lines columns` — "Every other money column is snake_case (`amount`, `currency`,
`gross_amount` …). `Label`/`Kind` are the odd ones out. Mapping-only change, no domain or API change, v1/v2
responses unaffected." CI green: all 922 tests. Tests use `EnsureCreated` on SQLite, and migrations don't run in CI.

```
git -C C:\Users\Owner\Desktop\gitvg\atlas diff main...training/incidents/004-canary-rollback
```

## Your job

1. Explain all three observations: r42 broke *before* it got any new code, the canary had zero errors, and
   the rollback raised errors to 40%. Draw the schema-vs-binary compatibility matrix.
2. Right now (11:15) you're stable on r43. What do you do next, and what must you **not** do? Consider
   `migrate` Down, restoring the backup, and "re-roll r42".
3. Rewrite this change so it could ship through this exact pipeline with zero errors. How many releases does
   it take?
4. Design a CI guard that runs without Docker and would have failed this PR. Then describe the stronger guard
   that needs a real database.
5. Fix the runbook: what does "rollback" mean when a release contains a migration?

Sealed answer: `training/_answers/INC-004.md`
