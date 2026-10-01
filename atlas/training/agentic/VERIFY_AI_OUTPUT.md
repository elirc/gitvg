# Verify-AI-output checklist (Atlas edition)

Tick each box with **evidence** (a command output, a file:line). "The agent said so" is not evidence.

## Build and tests
- [ ] `dotnet build -warnaserror` passes in the worktree, run by me.
- [ ] `dotnet test` count before vs after: expected +N new tests, 0 removed. `git diff --stat main -- tests/`
      shows no edits to golden or use-case tests except the fakes the spec allowed.
- [ ] I made each new test fail on purpose (revert one line of the fix) and saw it go red. A test that can't fail
      is decoration.

## Read the diff, not the summary
- [ ] Every file in `git diff --stat` is one I expected from the spec. Unexpected files are explained.
- [ ] No `TODO`, `NotImplementedException`, `// for now`, a hard-coded worker count, a `catch { }`, or a returned default
      where a real value belongs (the `NoUnpaidLeaveCalendar` pattern: a plausible stub that ships).
- [ ] No new `DateTime.Now/UtcNow` anywhere (the Domain is scanned, Application isn't).
- [ ] Every new query filters by `OrgId` (or joins through something that does). The cross-org test exists.

## Check the claims against the code
- [ ] "Query count is constant": I read the interceptor output for 3 and 300 workers myself.
- [ ] "Numbers unchanged": `PayrollCalculatorGoldenTests`, `PreparePayrollRunTests` and `PreparePayrollRunVendorTests` are
      green **and unmodified** (`git diff main -- <those files>` is empty).
- [ ] "Race returns 200": there's a test with two scopes and it asserts the status *and* that only one run row exists.
- [ ] Any performance number in the PR description was measured and the command is quoted. Otherwise it's
      removed.

## Data and migrations
- [ ] Any migration is additive. `Down` exists and I've read it. Index builds are online-safe
      (`CONCURRENTLY` / `ONLINE`). (INC-004 is why.)
- [ ] The snapshot (`AtlasDbContextModelSnapshot.cs`) diff matches the migration.

## Contracts and operability
- [ ] `docs/openapi/atlas-v1.json` is unchanged (this ticket has no contract change). If it changed, why?
- [ ] No payroll amounts or worker ids in new log lines (INC-005).
- [ ] New failure paths map to the right problem type in `AtlasExceptionHandler`, and no raw `DbUpdateException`
      reaches the client as a 500.
