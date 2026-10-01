# M1: reference answer (the determinism contract)

## Recorded vs recomputed (Q1)
| Recorded (durable) | Recomputed on every delivery |
|---|---|
| `Run.trigger`, `Run.versionId` (→ an immutable definition) | the step list and order (from the definition: safe *only if* the version is pinned) |
| `StepRun.output` / `outputRef` per completed step | rendered inputs for *not-yet-completed* steps (templates over the trigger and prior outputs) |
| `StepRun.idempotencyKey` | idempotency keys (derived again: must equal the recorded key) |
| RunEvent (not used for resume) | connection tokens (**current**, not historical) and the connector code (**current** deploy) |

Relay is "checkpoint + recompute the frontier", not event replay. Its non-determinism risks are therefore narrower than Temporal's, but real:
1. **Definition drift**: resolving anything other than the pinned version (incident 001).
2. **Identity drift**: step ids that don't denote the same activity (positional ids, duplicates).
3. **Input drift**: a rendered input that depends on something not recorded: a missing offloaded blob (`{}`), a connector code change between attempts (a new field default), time.
4. **Key drift**: a key that depends on anything but `(runId, stepId)` or the rendered input.

## The contract (what they should write)
1. A run executes exactly the definition it was pinned to. Always.
2. A step id is an opaque, unique, never-reused identifier of an activity within a relay's lineage.
3. The rendered input of a step is a pure function of (trigger, prior recorded outputs, definition). Anything else (time, random, external reads) must itself be a recorded step.
4. The idempotency key of a step is a pure function of (runId, stepId [, rendered input]) and is recorded before the call.
5. On resume, any mismatch between the recorded checkpoints and the definition is a hard failure, never a guess.

## Enforcement (the cheap three)
- Builder: `id: crypto.randomUUID()` at add time (or `slug-<nanoid>`). API draft validation: `new Set(ids).size === ids.length`, else 422.
- Resume guard in `executeVersioned`/`executeDagVersioned`: `for (const cp of checkpoints) { const s = def.byId(cp.stepId); if (!s || s.connector+'.'+s.action !== cp.activity) throw new NonDeterministicResume(cp.stepId) }`.
  This needs `StepRun.activity` (connector.action) recorded, so it's an additive column.
- Rehydrate: `if (sr.outputRef && raw == null) throw new MissingCheckpointBlob(sr.outputRef)`. Offloads need a *durable* store (S3/Postgres large objects), never `MemoryObjectStore` in prod.

## Q2 to Q4
- Index refs (`steps.1`) break when steps are inserted. Id refs (`steps["s-7f3a"]`) survive edits. The expression language needs a keyed `steps` scope (a map, not an array).
- A `StepRun.inputHash` (sha256 of the canonical rendered input) lets resume **detect** input drift: if the recomputed hash differs for a step that was *started* but not completed, the
  retry isn't the same activity → park for a human.
- At 3 am: **fail** with a specific status (`needs_attention`) and a notification. A retry can't fix non-determinism, and parking silently hides it.

## Grading
Strong answers distinguish Relay's model from event-sourced replay, and treat "current connector code" as a non-determinism source. Weak answers only say "pin the version".
