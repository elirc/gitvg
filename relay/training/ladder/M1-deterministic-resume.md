# M1: Deterministic resume. Write the rules down, then enforce them

**Context.** Relay resumes a run by skipping every step whose id has a `succeeded` StepRun and rehydrating its output (`worker.ts:160-167`, `dag-exec.ts:68-71`).
That's only correct if "the same step id" means "the same activity with the same inputs" on every delivery. Today:
- step ids are positional and can collide (`apps/web/src/app/builder/page.tsx:79`: delete + add → two `s1`s);
- rendered inputs can depend on things outside the recorded history (`Date.now()`? a connection's current token scopes? an offloaded output that only lives in memory, `worker.ts:29`);
- nothing checks that checkpoints match the definition being executed.
Do incident 001 first.

**Ticket.** "Write Relay's *determinism contract* (the rules a run must obey so resume is safe), then enforce the three cheapest rules in code."

**Constraints**
- No framework swap (see the Temporal discussion in ADR-0009). This is about Relay's hand-rolled model.
- Existing published versions with positional ids keep working. You may not rewrite history rows.

**Definition of done**
- [ ] `docs`-style contract (1 page, in your PR description): what is recorded, what is recomputed on resume, and which inputs are *forbidden* to be non-deterministic.
- [ ] Builder: stable ids (generated once, never renumbered). API draft validation rejects duplicate step/node ids (422).
- [ ] Engine resume guard: every checkpointed `stepId` must exist in the pinned definition with the same `connector.action`, or the run fails with `NON_DETERMINISTIC_RESUME` (event + status).
- [ ] Offloaded outputs: a missing blob on rehydrate is an **error**, not `{}` (`worker.ts:150-153`).
- [ ] Tests for each rule, including "resume across a publish executes the pinned version".

**Explain before touching**
1. Temporal replays *code* against recorded *events*. Relay skips *steps* using recorded *checkpoints*. Which of Relay's inputs are recorded and which are recomputed? Make two lists.
2. Why is `{{steps.1.output.id}}` (an index) more fragile than `{{steps.send-welcome.output.id}}` would be? What would the expression language need?
3. Which of today's checkpoint fields would you need in order to *detect* non-determinism (not just prevent it)? Is a hash of the rendered input useful?
4. What do you do with a run that fails the guard at 3 am: retry, park, or fail? Who gets told?

<details><summary>Hints</summary>

- Recording the rendered input hash on StepRun lets resume compare "what I'd send now" vs "what I sent then".
- Relevant pages: [02 idempotency](../../../../opusorganize/apprenticeship/curriculum/02-idempotency.md) (key scope), [05 verify](../../../../opusorganize/apprenticeship/curriculum/05-verify-before-trust.md).
</details>

Answer: `../_answers/ladder-M1.md`
