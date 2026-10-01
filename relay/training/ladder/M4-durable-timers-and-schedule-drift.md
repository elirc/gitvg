# M4: Durable timers, and schedules that don't drift

**Context.** Relay has no durable time. Retry-After waits are `setTimeout` inside the worker (`executor.ts:70`). Schedule triggers exist only as pure helpers
(`apps/engine/src/triggers/schedule.ts`: `intervalForTier`, `staggerOffsetMs`, `recoveryRuns`) with **no scheduler process** calling them. `TriggerBinding.misfirePolicy`
is stored and never read. Incident 002 shows what happens when a timer lives only in Redis.

**Ticket.** "Ship schedule triggers for real (every N minutes by plan tier, staggered, with the stored misfire policy) and a durable timer primitive the engine
can use for long back-offs and, next quarter, 'wait 2 days' steps."

**Constraints**
- Timers survive a worker crash **and** a Redis flush (Postgres is truth).
- No drift: tick *k* of a binding fires at `anchor + stagger + k·interval`, not "last fire + interval" (which accumulates every delay).
- One scheduler replica must be safe to run *alongside* another during deploys (no double-fire).
- Misfire after a 3-hour outage: `skip` → 0 runs, `runOnce` → exactly 1 (`recoveryRuns`).

**Definition of done**
- [ ] `Timer` table (`id, kind, runId?, bindingId?, fireAt, firedAt, dedupeKey UNIQUE`) + a poller using `FOR UPDATE SKIP LOCKED`, which inserts the Run and marks fired in **one transaction**, then enqueues.
- [ ] Schedule tick keys: `dedupeKey = bindingId:tickIndex` so two schedulers can't create two runs for one tick.
- [ ] Engine parks long waits into `Timer` instead of sleeping (fixes incident 002 properly).
- [ ] Tests with a fake clock: drift over 1,000 ticks = 0, the misfire policies, two pollers racing → one run per tick.

**Explain before touching**
1. Why does "next = last fire + interval" drift, and by how much per day if each tick is 300 ms late?
2. Poller interval vs timer precision vs DB load: choose numbers for 200k active schedules and justify them.
3. What should happen to ticks while a relay is unpublished, or while its org is over quota?
4. How is this different from BullMQ repeatable jobs, and why might you still reject them here?

<details><summary>Hints</summary>

- Pattern = outbox-for-time: [curriculum 01](../../../../opusorganize/apprenticeship/curriculum/01-transactional-outbox.md). Clock skew between replicas: use `now()` from Postgres.
</details>

Answer: `../_answers/ladder-M4.md`
