# Finite checks and explicit database limits

Verification runs the complete finite Vitest suite, TypeScript typecheck, architectural lint and Next production build. Exact command records and logs are linked in the evidence table after packaging. The project uses pnpm and its existing lockfile; client generation is recorded separately because it creates the Prisma types required by type inference. A successful installation or generated client is not counted as a test result.

The added regressions cover shared buyable predicates, lean relation selection, a twelve-card mapping with bounded repository calls, null and stale price windows, positive-stock semantics, defensive variant absence, JSON attribute ownership and strict URL integer parsing. Earlier money, pagination and component tests remain part of the full suite. Unit tests use repository or Prisma-client spies and do not require a live PostgreSQL connection.

Build verification uses an inert loopback database URL. The existing product detail generateStaticParams implementation already catches unavailable database reads and returns an empty static-parameter list. That fallback was not introduced to hide a failure in this change. The build therefore validates compilation and route integration, but it does not prove live catalog queries or pre-rendered product content. No user database is migrated, seeded or reset for this verification.

The repository-query assertions establish intended predicates and selected relations. They do not measure exact SQL counts or query latency. Prisma can load relations in a bounded set of batched statements, so performance claims are limited to removing per-card application follow-ups. A production workload benchmark and provider integration fixture would be separate evidence.

The denormalized sort summary still needs maintenance by future write paths, and separate count/list queries do not promise a concurrent snapshot. Cart and checkout remain future curriculum work. Use the original snapshots to review the implemented read changes, preserve the existing architectural rules, and rerun relevant commands after later source edits rather than treating this report as permanent validation.

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)

## Recorded command evidence

The full suite passed **83 tests**. Counts refer to tests, not commands.

| Check | Exact command arguments | Exit | Evidence |
|---|---|---:|---|
| `resume14-tests-02` | `["pnpm.cmd", "exec", "vitest", "run", "--maxWorkers", "2", "--minWorkers", "1"]` | 0 | [record](evidence/resume14-tests-02.json), [log](evidence/resume14-tests-02.log) |
| `resume14-types-02` | `["pnpm.cmd", "typecheck"]` | 0 | [record](evidence/resume14-types-02.json), [log](evidence/resume14-types-02.log) |
| `resume14-lint-01` | `["pnpm.cmd", "lint"]` | 0 | [record](evidence/resume14-lint-01.json), [log](evidence/resume14-lint-01.log) |
| `resume14-build-01` | `["pnpm.cmd", "build"]` | 0 | [record](evidence/resume14-build-01.json), [log](evidence/resume14-build-01.log) |
| `resume14-generate-01` | `["pnpm.cmd", "db:generate"]` | 0 | [record](evidence/resume14-generate-01.json), [log](evidence/resume14-generate-01.log) |
