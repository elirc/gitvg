# J1 — Filter the payroll-run index by state (junior)

## Context
`GET /api/v1/payroll/runs` (`src/Atlas.Api/Endpoints/PayrollEndpoints.cs`, `MapRuns`) returns an org's runs
newest-first with a keyset cursor (`X-Next-Cursor`, `ListPayrollRuns`, `TimelineCursor`). Runs move
`Draft → InReview → Approved → Executed` (`src/Atlas.Domain/Payroll/PayrollRunState.cs`). The HR portal's
"Waiting for your approval" widget currently pages through *every* run and filters in the browser.

## Ticket
> **ATLAS-212** As an org admin I want `GET /api/v1/payroll/runs?state=InReview` to return only runs in that
> state, still newest first and still paginated, so the approval widget loads one small page.
> An unknown state (`?state=Pending`) must be a clear client error, not an empty list.

## Constraints
- v1 is shipped. Omitting `state` must behave **exactly** as today (same order, same cursor format).
- Follow ADR-0002: invalid input is `400 invalid-request` problem+json, and the limit is rejected, not clamped.
- The cursor must stay valid *within* a filtered listing. Decide what happens if a client reuses an
  unfiltered cursor with `?state=`, and write that down.
- No new NuGet packages.

## Definition of done
- Use-case unit test(s) in `tests/Atlas.Application.Tests/Payroll/PayrollReadsTests.cs` (the in-memory fakes
  in `Fakes/PayrollFakes.cs` need the filter too).
- Api test(s) in `PayrollEndpointsTests`: filter works, `?state=pending` (case?) and `?state=Pending` are 400,
  pagination with a filter returns the next page correctly (3 runs, `limit=1`).
- `docs/openapi/atlas-v1.json` re-blessed (`ATLAS_UPDATE_OPENAPI=1 dotnet test`). Confirm the diff is *only*
  the new query parameter.
- `docs/http/payroll.http` has an example request.

## Explain before touching (write your answers first)
1. Which files change, per layer (Contracts / Api / Application / Infrastructure / tests)? Which layer
   should parse `"InReview"` into `PayrollRunState`, and why not the repository?
2. What SQL will EF generate for the filtered keyset page? Which existing index serves it
   (`PayrollConfigurations.cs`), and is it still a good index once `State` is in the WHERE clause? At what
   data size would you add `(OrgId, State, CreatedAtUtc, Id)`?
3. Is `?state=inreview` valid? What does `Enum.TryParse` do with `"3"` or `"Draft,Executed"`? (Try it.)
4. Is this change additive for existing clients? Prove it with the OpenAPI diff, not by assertion.
5. What's the smallest test that would catch "filter applied after `Take`" (the classic bug where page 1 has
   fewer than `limit` items but more exist)?

<details><summary>Hints</summary>

- `Enum.TryParse<PayrollRunState>(value, ignoreCase: true, out var s)` accepts numeric strings and
  comma-lists for non-`[Flags]` enums too. `Enum.IsDefined` plus a name check is stricter.
- Push the filter into `IQueryable` **before** `.Take(fetch)` in `PayrollRunRepository.ListForOrgAsync`.
- State is stored as text (`HasConversion<string>()`), so the SQL compares strings.
</details>

Sealed answer: `training/_answers/J1.md`
