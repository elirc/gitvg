# Change request: "Delay" step ("wait 2 days, then continue")

**From product:** "Our #1 requested feature. Builders want a Delay step in the middle of a relay: 'send the welcome email, **wait 2 days**, send the tips email'. Options: a
fixed duration (1 minute to 30 days) or 'until a date from the trigger'. It must survive deploys and outages. If Relay was down when the delay ended, continue as soon as it's back."

**Before any agent writes code**, write down (≤ 1 page):
1. **Where it belongs:** which files and modules change (definition schema, builder UI, API validation, engine executors, anything new). Which *existing* mechanism does the wait's
   completion ride on (checkpoints? keys? pinned versions?).
2. **Data changes:** new tables/columns/indexes, and whether this is an expand-only migration.
3. **Execution semantics:** what the engine does when it reaches a delay step, what state the Run is in during the wait, what wakes it, and what the checkpoint for the delay step contains.
4. **Failure windows:** worker dies right after scheduling the wake-up; Redis is flushed during the wait; the relay's v2 is published during the wait; the wake-up fires twice.
5. **Tests:** which unit, integration and lab checks prove it.
6. **What you'd refuse to build in v1** and why.

Then compare with `../_answers/navigation-change-request.md`.
