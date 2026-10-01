# Project stories (STAR). Complete them *after* doing the work. Numbers must be ones you measured.

## 1. Debugging: "the engine had never run" (review #1, ladder J1)
- **S:** A workflow engine with 151 green tests and ADRs claiming durable execution.
- **T:** Verify the durability claims before building on them.
- **A:** I built a lab (Postgres + Redis + the fake vendor farm + the real worker) and the first run crashed: `Queue name cannot contain :` in the locked BullMQ. Then… (your J1 fix, the
  shared constant, and the gated integration test).
- **R:** ___ (e.g. "four P0/P1 bugs invisible to CI surfaced in the first hour of running it").
- **Lesson:** a green suite proves what it exercises. Ask what it exercises.

## 2. Incident: duplicate messages after a node rotation (incident 003)
- Use your postmortem. Must include: why emails *didn't* duplicate (the vendor key) but chat did, the BullMQ stalled vs failed distinction, and the regression test you added.

## 3. Trade-off: where a timer should live (incident 002 → ladder M4)
- A timer in a deduplicated Redis job vs a Postgres Timer table + poller. Include the drift math (86 s/day) and why you rejected BullMQ repeatables.

## 4. Migration / versioning: publishing v2 while runs are in flight (incident 001 → M1/M3)
- Positional step ids + "resume on latest" = a duplicate welcome email. The determinism contract you wrote, and the guard.

## 5. Agent-caught (or agent-missed) bug: the lease PR (agentic/WORKFLOW.md)
- What the implementer agent got wrong, what the reviewer caught, what *you* caught that both missed, and how you verified it (two workers, a 45 s stall).
