# M3: reference answer (versioning in-flight runs)

## Q1: what main does today
(a) Executing runs keep `run.version` (pinned at creation, `relays.ts:143`) and finish on v1. Correct by accident: nothing states it. (b) Queued-not-started runs are also pinned → v1.
(c) Waiting/retrying: on main there's no waiting state and no run-level retry. A failed run stays failed (review #4). (d) Replay: `versionId` defaults to the source run's
(`relays.ts:161`) but may be any version, and **no** check that it belongs to the same relay (`findUnique({ where: { id: versionId } })`), so you can replay onto another org's version id
if you know it. That's a security bug worth one line.

## Policy (reference)
- **Pin (default).** A run's version is immutable. v2 affects only runs created after publish.
- **Drain (opt-in).** On publish, the relay's triggers pause (`TriggerBinding.active=false` for new events, which are buffered by the vendor or by our dedupe store) until v1 in-flight = 0 or a
  deadline passes. It's for changes that must not interleave (e.g. a new sheet schema).
- **Migrate (explicit, per run, rare).** A mapping `{ fromStepId → toStepId | "drop" }` validated against checkpoints. A dry-run lists the steps that will run, be skipped, or be orphaned. It
  records `Run.migratedFrom`. Never automatic.
- **Patch markers** (Temporal-style): the definition may contain `"since": "v2"` on a step, so runs pinned to v1 skip it and newer runs execute it. It's cheap for *additive* changes, and it
  avoids the "which version am I?" problem for long runs. It becomes dangerous when it accumulates, so require cleanup after the oldest run on the old version finishes.
- `RelayVersion.status`: draft → published → retired, with a partial unique index "one live version per relay" (`WHERE status='published'`). The previous version is retired on publish,
  in the same transaction.

## Replay semantics (Q3)
"Retry my failed run with the fix" = the same *logical* run. It should reuse the original run's key namespace (`origRunId:stepId`) for steps that already succeeded, and
**skip** them (their checkpoints carry over into the new run as `copiedFrom`), so no keyed step re-fires. "Re-run this for a new customer" = a new logical run with new keys. Two different
buttons. Today's single "Replay LIVE" silently does the second thing while the runbook promises the first (review #5).

## Publish response (Q4)
```json
{ "published": { "id": "…", "version": 2 },
  "inFlight": { "v1": { "running": 12, "waiting": 3, "queued": 40 } },
  "policy": "pin",
  "warnings": ["3 runs are waiting on v1 and will resume on v1", "step ids s1..s3 changed meaning vs v1 (positional ids)"] }
```
The second warning is only possible once ids are stable (M1). Until then, diff by `connector.action` sequence.

## Tests
Publish during an in-flight run (a lab-style integration test) → the run's executed StepRuns ⊆ v1's ids. A replay onto v2 of a v1 run failed at s1 with carry-over → s0 isn't re-sent (vendor count).
