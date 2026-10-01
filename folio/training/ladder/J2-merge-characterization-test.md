# J2 · Pin down what a merge actually does (characterization tests on real Folio documents)

**Rung:** junior · **Time:** half a day · **Skills:** unit tests for merge behaviour, deterministic CRDT tests, reading results you didn't expect (curriculum 04)

## Context
All of Folio's convergence tests use `Y.Text("t")` or `Y.Array("doc")` (`offline.convergence.test.ts`, `splitbrain.convergence.test.ts`).
None uses the real document shape, a `Y.XmlFragment("prosemirror")` built from `folioSchema` via `docFromProseMirrorJSON`
(`packages/collab/src/ydoc.ts:25-28`). Support keeps asking "what happens if two people edit the same thing offline?" and
engineering keeps answering "the CRDT merges it". Nobody has written down *how*.

## Ticket
> **FOL-219** Add `packages/collab/src/merge.characterization.test.ts`. It starts from this document:
> paragraph "Agenda", paragraph "Budget review", a todo list with one unchecked item "Book room".
> Two replicas copy it, go offline, make the edits below, then heal (exchange full state both ways). For each scenario, assert
> **exactly** what both replicas contain afterwards.
> 1. A deletes the "Budget review" paragraph. B appends " (Q3 numbers attached)" inside it.
> 2. A checks "Book room" (`checked: true`). B sets it to `false` (for example after un-checking and re-checking).
> 3. Both type at the same offset in "Agenda": A inserts " — Monday", B inserts " (draft)".
> 4. (your choice) one more scenario a support engineer would ask about.

## Constraints
- Build replicas from `docFromProseMirrorJSON` and read results with `proseMirrorJSONFromDoc`. Edit via the Yjs XML API
  (`XmlElement`/`XmlText`), as y-prosemirror would.
- The tests must be **deterministic**: 20 consecutive runs, same result. (Hint: what decides the tie-break, and is it random?)
- Assert convergence (A equals B) **and** the concrete outcome. Name each test after the behaviour, e.g.
  `"a block deleted by one user takes the other user's concurrent edits inside it with it"`.

## Definition of done
- The file, green 20× in a row (`for i in $(seq 20); do pnpm --filter @folio/collab exec vitest run merge.char; done`).
- A 5-line comment block at the top of the file summarizing the merge rules you observed, in plain English, for support.
- One sentence per scenario on whether the outcome preserves both users' **intent**, and which ones need UX (feeds ladder M4).

## Explain before touching
1. Before running anything, predict each scenario's outcome and write it down. You'll compare later.
2. Scenario 2: Yjs maps (XML attributes) are last-writer-wins. "Last" by what? Wall clock? Arrival order? Something else?
3. Scenario 3: both inserts survive, but in which order, decided by what? Why does that make a naive test flaky?
4. Why do the existing tests using `getText("t")` not tell you anything about scenario 1?
5. Where in the app would you surface scenario 1 to users, if at all?

<details><summary>Hints</summary>

- `doc.clientID` can be set before any edit.
- `frag.delete(1, 1)` deletes the second block. `((frag.get(1) as Y.XmlElement).get(0) as Y.XmlText).insert(13, "…")` edits inside it.
</details>

Sealed answer: `training/_answers/ladder-J2.md`
