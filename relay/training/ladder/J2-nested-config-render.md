# J2: "Our signup sheet stopped getting rows, and every run says succeeded"

**Context.** Lab reproduction (`seed.mts --reset --preset welcome-sheet --runs 2`): both runs `succeeded`, MailPost got 2 emails, and SheetLite has **one** row, containing
`{"email":"{{trigger.email}}","mail":"{{steps.0.output.id}}"}`, from an *earlier* run. The second and later runs added nothing.

**Ticket.** "Templates inside nested step config (objects/arrays) aren't rendered. Fix rendering so SheetLite rows contain real values, and make sure a template that
fails to resolve fails the step instead of writing garbage."

**Constraints**
- Rendering must stay single-pass (the S13 template-injection fix in `packages/expr/src/render.ts`: an output containing `{{…}}` is data, not a template).
- Type preservation applies at every depth (`"{{trigger.count}}"` alone stays a number).
- Both executors render config: `executeVersioned` (`worker.ts:94-98`) and `executeDagVersioned` (`worker.ts:208-209`). Fix it once.

**Definition of done**
- [ ] One `renderDeep(value, scope)` in `@relay/expr` (or `@relay/shared`) with unit tests: nested object, array, number preservation, the injection case, a missing path.
- [ ] Both engine paths use it. A lab re-run shows 2 distinct rows for 2 runs.
- [ ] You can explain why the second run's row *vanished* rather than duplicating (hint: SheetLite's idempotency key). Write that down as a follow-up ticket.

**Explain before touching**
1. Trace `config.values.email` from the RelayVersion JSON to the HTTP body SheetLite receives. Which functions touch it?
2. Which idempotency strategy does `sheetlite.add-row` declare, what is the key built from, and what did the unrendered values do to that key across runs?
3. What's the difference between "render failed → step fails" and "render failed → literal string sent"? Which is worse for a customer, and why?
4. Which tests would you add at the `expr` level vs the engine level?

<details><summary>Hints</summary>

- `render()` handles strings. Recursion over `Array.isArray` / plain objects is the whole change.
- `connectors/src/sheetlite.ts:28-34` for the key.
</details>

Answer: `../_answers/ladder-J2.md`
