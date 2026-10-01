# Technical questions — model answers (short; the linked file has the depth)

1. "Can a conformant existing client observe it?" (`docs/concepts/contract-evolution.md`). Looks additive but isn't:
   omitting nulls (INC-002), reordering a list, changing number formatting, new enum values in `state` (S2's
   `Preparing`), and money as a string.
2. Every calculator emits lines already grouped EE → unpaid → ER (the ⚠️ comment in `PayslipV2Mapping.cs`). Pin it with a
   test using a fake vendor that *interleaves* kinds: v1 must still reflect the stored order (or the test documents
   the reorder), plus raw-JSON goldens. → M3.
3. An Api endpoint filter with `TimeProvider`, tested with a frozen clock after the date. First you need per-route,
   per-version usage (M4 route tag), contact with callers, and a webhook announcement. → M3.
4. It tells the client whether the run is new or existing (ADR-0008). A concurrent double-submit should get 200 +
   the existing run. Today the loser hits the unique index → an unmapped `DbUpdateException` → 500. → M2, review #5.
5. `(OrgId, PeriodStart) INCLUDE (amount/currency/RunId/WorkerId)`: a seek on the org+month range with no heap or
   key lookup per row. Postgres index-only scans need the visibility map. SQL Server INCLUDE removes the Key Lookup.
   Build online. → M1.
6. Worker history (INC-001), the org+month cost report (M1), anything by `WorkerId` or `OrgId`. `RunId` serves only
   run-detail loads.
7. SQLite stores decimal as TEXT (the test provider). Change when fold size is large (M1 numbers). Keep tests honest
   with a Postgres/SQL Server contract suite, or accept two paths explicitly. → tradeoffs T1.
8. The migration job renames → the old revision breaks immediately, the canary is healthy, and rollback routes
   everything to the broken binary. Don't rename, or do expand/contract across 3 releases. → INC-004.
9. A SHARE lock blocks inserts (prepare's commit). Use `CREATE INDEX CONCURRENTLY` / `WITH (ONLINE = ON[, RESUMABLE = ON])`.
10. Both miss `FindByNaturalKeyAsync` and both compute. The first commit wins, the second gets a unique violation
    → 500. The data is correct and the UX is wrong. Fix: catch the unique violation on that index → re-read → 200.
11. `IsMoneyMoving` matches `/pay` and `/execute` only. Prepare is idempotent by natural key, so a key is "nice to
    have". But the race (Q10) and the long run time (M2) argue for honouring a key there too, and for S2's 202 model.
12. Every replica drains the same due rows (no claim or lock) → systematic duplicate webhooks. Use a single dispatcher
    replica, or row claiming (`FOR UPDATE SKIP LOCKED` / `UPDLOCK, READPAST`). → S1, review #11.
13. No. It deserializes both into DTOs (tolerant) and compares v1 with v2 flattened by the *same* mapping. It proves
    consistency between versions, not stability over time. → review #7, M3.
14. A plan or volume test on a real engine (Testcontainers + seeded rows + an `EXPLAIN` assertion), or a nightly
    staging job. It costs Docker in CI, which `ci.yml` avoids by design. A cheap substitute: a model-metadata index
    test per critical query. → INC-001.
15. Build the real host's `IServiceProvider` (not the test factory), resolve every port, and assert that no
    implementation type name matches `^(No|Stub|Fake|Null)` in the `Atlas.Infrastructure` assembly. → J2.
16. `GetPayslip`, `GetPayrollRun`, `ListPayrollRuns`, `ListPayCycles`. It's latent because only `RegisterOrg`
    creates memberships (OrgAdmin). Fix: `RequireRole(OrgAdmin, HrManager)` plus an Employee-self rule for
    their own payslip, with deny rows in `PayrollAuthzMatrixTests`.
17. Log injection or forgery: CR/LF or control characters could fake log lines or break parsers, and unbounded
    length could bloat logs. It bounds to 128 and strips control characters.
18. `status=200`. The exception unwinds through telemetry's `finally` before `UseExceptionHandler` sets the status,
    and the handler also clears the correlation header. Move telemetry outermost + `OnStarting`. → M4 (verified).
19. Live: nothing downstream (restart signal). Ready: the DB gates, outbox lag is reported only. Gating on lag would
    cascade a background problem into a front-door outage (ADR-0018).
20. The provider defaults to `sqlite`, and the Npgsql-style connection string is handed to SQLite → startup fails
    (a SQLite keyword error). That's loud and good. But if the connection string is *also* missing: `Data
    Source=atlas.dev.db`, `migrate` runs `EnsureCreated`, the self-check `CanConnect` passes, and each replica writes
    to an ephemeral local file. That's silent. Fail closed outside Development. → S1, review #3.
