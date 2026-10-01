# Agentic exercise — rubric

| Area | 0 | 1 | 2 |
|---|---|---|---|
| Spec invariants | missing or vague | listed | listed *with the test that guards each one* |
| Port design | agent chose it | you chose it, loosely | signatures written, org-scoping explicit, parameter-limit strategy stated |
| Reviewer prompt | generic | scoped | scoped + demands a failing test per finding |
| Verification | trusted the summary | ran the tests | ran the tests, broke them on purpose, read the diff, checked every claim |
| Race handling | ignored | described | tested (two scopes, one row, 200) |
| Explanation | restates the diff | explains the mechanism | explains the mechanism, what still grows with N, and the next step (S2), with no unsupported claims |

**Typical agent failure modes on this ticket (watch for them):**
- Rewrites `PreparePayrollRunTests` to fit the new code ("updated tests to match implementation"). That's an
  automatic fail of the invariant.
- Ships `ids.Contains(...)` with 25k ids and never tests SQL Server's 2,100-parameter limit, or claims it's fine.
- Moves EF types into Application "for performance" (the architecture test catches it, if it was run).
- Wraps the unique-violation catch around *all* `DbUpdateException`s, swallowing real failures.
- Reports "prepare now takes 4 s" without a measurement.
- Leaves `NoUnpaidLeaveCalendar` in place and batches the stub, "optimizing" a function that returns zero.

A score of 9+/12 plus a reviewer grade of 8+/10 on your explanation = done.
