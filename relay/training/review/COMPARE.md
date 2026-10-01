# Compare: my review vs the reference (`../_answers/review.md`)

Fill this in *after* you've written your own list. The score doesn't matter much. What matters is the pattern behind each miss.

| Ref # | Found it? (Y / partly / N) | My severity vs ref | If missed: what I would have needed to look at |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| … | | | |

## Findings I had that the reference doesn't
(Keep them. If they're real, they count. If they're wrong, write down why.)

## Patterns behind my misses
Tick the ones that apply and add one sentence of evidence for each:
- [ ] I trusted a comment/ADR/runbook instead of finding the calling line.
- [ ] I read the happy path and never asked "what if the process dies here?"
- [ ] I didn't check which library version the lockfile actually pins.
- [ ] I treated fire-and-forget (`void …catch(() => {})`) as harmless.
- [ ] I didn't ask what a green test suite exercises (pure functions vs real Redis/Postgres).
- [ ] I didn't follow an idempotency key to the system that enforces it.
- [ ] I skipped the data-growth question: "what does this table look like after a year?"

## One habit I'll use in my next review
