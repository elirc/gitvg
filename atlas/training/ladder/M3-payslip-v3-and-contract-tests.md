# M3 — Payslip v3, v2 deprecation, v1 sunset, and contract tests that actually guard them (mid → senior)

## Context
Payslips have two shapes today (ADR-0015): v1 (`/api/v1/payslips/{id}`, flat `Kind`-tagged lines, **deprecated**
with `Deprecation`/`Sunset: Thu, 15 Jul 2027`/`Link` headers stamped by `ApiDeprecation.StampPayslipV1`) and v2
(`/api/v2/payslips/{id}`, grouped lines). v1 is built as an adapter over v2 (`PayslipV2Mapping.ToDto`).
`PayslipVersioningTests` claims to prove v1 is unchanged "byte-for-byte". Read it carefully before trusting that.

Three things now land together:
- **Product:** partners reconciling multi-country payroll want each payslip in the org's *reporting currency*
  as well (e.g. PHL payslip in PHP **and** USD at the run's FX rate), and a stable machine `code` per line
  (`"DEU.PENSION_EE"`) because labels get translated.
- **Platform:** v1 hits its sunset in 2027. After that date it must answer **410 Gone** with a problem+json
  pointing at v3, not 404 and not 500.
- **Integrations lead:** "Every partner incident this year was a contract break our tests didn't see."
  (See INC-002 if you've done it.)

## Ticket
> **ATLAS-360** Ship `GET /api/v3/payslips/{id}` with reporting-currency amounts and line codes. Deprecate v2
> (announce a sunset ≥ 12 months after v3 GA). Implement v1's post-sunset behaviour behind a date check.
> **Before any of that**, add contract tests that would fail on *any* observable change to v1 or v2 JSON.

## Constraints
- **v1 and v2 bodies must not change by one byte.** Only headers may be added to v2.
- The Domain doesn't learn about versions (ADR-0015: versioning lives in mapping). `Payslip` must **not** get
  a reporting-currency column unless you can defend the migration and immutability story
  (`PayslipImmutabilityTests`).
- The FX rate used must be **the same every time the payslip is read**, including years later.
  `IFxRates`/`FxRateTable` is static today. Ask yourself whether that's enough.
- Money on the wire: decide whether v3 amounts are JSON numbers or strings, and write down why (review finding 17).

## Definition of done
1. **Golden contract tests first (red → green on main):** raw-JSON goldens for v1 and v2 payslip, v1 run detail
   (with and without payslips, which exercises nulls) and v1 run list, stored under `tests/Atlas.Api.Tests/Contracts/`.
   Ids and timestamps are normalized, the comparison is a string compare, and there's a bless switch like
   `ATLAS_UPDATE_OPENAPI`. Show that applying INC-002's one-line change makes them fail.
2. v3 endpoint + `PayslipV3Dto` in `Atlas.Contracts/V3`, a mapping in `Atlas.Api/Mapping`, and tests.
3. v2 responses stamp `Deprecation`/`Sunset`/`Link rel="successor-version"`. A helper generalizes
   `ApiDeprecation` instead of copying it.
4. v1 after sunset: 410 problem+json with a link to v3. It's tested with a frozen `TimeProvider` (never
   `DateTime.UtcNow`), and it's announced through a webhook event type.
5. The ADR-0015 amendment: the policy for N concurrent versions, the minimum sunset window, and how usage per
   version is measured before a sunset is enforced.

## Explain before touching
1. Why do `PayslipVersioningTests` and `OpenApiDriftTests` both miss a serializer-behaviour change? Name what each
   one actually pins.
2. Where does the reporting-currency rate come from, and where is it **stored** so a 2026 payslip read in 2028
   shows the same USD? (Options: on the run at prepare time, a rate snapshot table, or recomputed. Pick one and
   defend it.)
3. Which layer decides "v1 is past sunset", and how is that tested without waiting until 2027?
4. How will you *know* v1 traffic is near zero before enforcing 410? (Hint: the request-duration metric has no
   route tag. See M4.)
5. What's the rollback story if v3 ships with a wrong line `code`? Is `code` itself now a contract?

<details><summary>Hints</summary>

- `JsonDocument` + `JsonSerializer.Serialize(doc, new JsonSerializerOptions { WriteIndented = true })` gives a
  stable pretty form for the golden. Normalize GUIDs and dates with a regex *before* comparing.
- `docs/concepts/contract-evolution.md` explains the additive-vs-breaking test well. Its claim that the proof
  already exists is the part to check.
</details>

Sealed answer: `training/_answers/M3.md`
