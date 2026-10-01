# Compare: my review vs the model review

Fill this in **after** writing `MY_FINDINGS.md`, with `_answers/review.md` open.

| # (model) | Model finding (short) | Did I find it? (yes / partly / no) | My severity vs model | If missed: which file did I not open, or which question did I not ask? |
|---|---|---|---|---|
| R1 | | | | |
| R2 | | | | |
| … | | | | |

## Findings I had that the model didn't
| My finding | Is it real? (prove or withdraw) | Severity |
|---|---|---|

## Pattern behind my misses (pick all that apply, then give one sentence each)
- [ ] I trusted a test's *name* instead of reading its assertions (look at the restore and chaos tests).
- [ ] I read modules in isolation and never traced an edit end to end (client → wire → room → DB).
- [ ] I assumed exported = wired (library-only hardening).
- [ ] I believed the docs/runbook/postmortem.
- [ ] I didn't think about **time**: messages arriving before setup finishes, handshakes in flight, reconnect timing.
- [ ] I didn't think about **versions**: old tabs, old schema, old protocol.
- [ ] I didn't measure cost against document size.

## One habit I'll use in the next review
> …
