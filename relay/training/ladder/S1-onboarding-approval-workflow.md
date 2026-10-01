# S1: A multi-day onboarding workflow with human approval and compensation

**Scenario.** Enterprise customer "Northwind" wants one relay for new-hire onboarding:
1. HR form submitted (webhook trigger) → 2. create the calendar events for week 1 (CalendarLite) → 3. **wait for the manager's approval** (a human clicks
Approve/Reject in an email; SLA 3 business days; a reminder after 24 h; escalate to the HR director after 48 h) → 4. on approve: create the laptop-order row (SheetLite)
and send the welcome pack (MailPost) → 5. **wait until the start date** (up to 30 days) → 6. post an intro in #team (ChatBox).
If rejected, or the approval times out, or the start date is cancelled: **undo** what's been done (cancel the calendar events, mark the laptop row cancelled, send an apology email).

**Operating constraints**
- Runs live for up to 35 days. Deploys happen daily, and v2 of this relay *will* be published while hundreds of runs are waiting (see M3).
- An approval click can arrive twice (email clients prefetch links), late (after the timeout), or for a run that was already compensated.
- ChatBox has no idempotency (at-least-once). CalendarLite and MailPost honour keys.
- 20k runs in flight at peak (a seasonal hiring wave). Engine workers must not be held by waiting runs.

**Deliverable: a design doc (≤ 4 pages)**, covering:
1. New primitives: `wait-for-signal` (a signal name, a correlation key, a timeout) and `wait-until` (a durable timer, M4). The data model (tables and columns) and how a signal is matched to a run.
2. The approval endpoint: authn for a click-from-email link (signed, single-use, expiring), idempotent signal delivery, and what happens to a late signal.
3. Compensation: a saga with a **compensation step per forward step** (declared in the connector, like idempotency strategies are). Order, retries, and what happens if a
   compensation itself fails (a human queue; never infinite). Where the "what has been done" list comes from (hint: StepRun checkpoints).
4. Versioning for 35-day runs: pin + an explicit migration path. What a builder sees.
5. Observability: the status vocabulary (`waiting_signal`, `waiting_timer`, `compensating`, …), SLO alerts (approvals overdue, compensation failures), and the run page.
6. The failure-window table: for each await in the flow, what if the process dies *there*?

**Explain before touching**: which of today's files change (`worker.ts`, `executor.ts`, `dag.ts`, `schema.prisma`, `connector-sdk/connector.ts`, a new API route), and which
existing mechanisms you reuse (checkpoints, keys, pinned versions).

Answer (reference design + rubric): `../_answers/ladder-S1.md`
