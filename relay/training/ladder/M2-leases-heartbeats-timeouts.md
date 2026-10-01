# M2: Activity idempotency under double delivery: leases, heartbeats, timeouts

**Context.** Three facts about main:
1. `execute` (`worker.ts:233-240`) sets `status: "running"` without checking who else is running the run. A stalled BullMQ job is re-delivered while the original may still be alive.
2. No vendor call has a timeout (`connector-sdk/src/http.ts:76`), and there's no heartbeat. `isStuck` and `CircuitBreaker` (`observability/breaker.ts`) have no callers.
3. `dedupeWindow` (ChatBox) isn't enforced anywhere (`idempotency.ts:28-32`).
Do incidents 003 and 005 first. They show the naive versions of this ticket.

**Ticket.** "Guarantee that at most one worker executes a given run at a time, that a hung vendor call can't hold a worker forever, and that a dead worker's run is
picked up within 60 s, without duplicate side effects for keyed steps and with at most one duplicate per window for ChatBox."

**Constraints**
- Postgres is the arbiter (ADR-0002). Redis may be used for the dedupe window, but losing Redis must not cause duplicates for keyed steps.
- Liveness is *state*, not history (incident 005).
- The change must work with 20 workers and a `concurrency` > 1 per worker.

**Definition of done**
- [ ] Run lease: `leaseOwner`, `leaseExpiresAt`, `fence` (int) on Run. Claim with a conditional `UPDATE … RETURNING`. Every checkpoint write includes `WHERE fence = $myFence`.
- [ ] Heartbeat = lease renewal every 10 s during a step. A sweeper reclaims expired leases and re-enqueues.
- [ ] Per-call timeout (J3) and the circuit breaker actually wired into `runAction`.
- [ ] `dedupeWindow` enforced with Redis `SET key NX PX windowMs` *before* the call, and the builder shows "at-least-once" for it.
- [ ] Tests: a two-claimer race (only one wins), a zombie worker's checkpoint write rejected by fence, a timeout → retry.

**Explain before touching**
1. Walk through: worker A stalls for 45 s (GC), B gets the job, and A wakes up and writes its checkpoint. Without a fence, what's in StepRun? With one?
2. What is the difference between BullMQ's job lock and your run lease? Why isn't the job lock enough?
3. Pick the lease duration, heartbeat interval and sweeper interval. Show the worst-case time-to-recover and the false-positive risk.
4. For each connector (MailPost, SheetLite, ChatBox, CalendarLite), what exactly happens on a duplicate delivery after your change?

<details><summary>Hints</summary>

- [curriculum 03](../../../../opusorganize/apprenticeship/curriculum/03-concurrency-races.md) (conditional UPDATE), [02](../../../../opusorganize/apprenticeship/curriculum/02-idempotency.md), [14](../../../../opusorganize/apprenticeship/curriculum/14-load-backpressure-timeouts.md).
- Fencing tokens: the lease owner's number must be checked by the *store*, not by the worker.
</details>

Answer: `../_answers/ladder-M2.md`
