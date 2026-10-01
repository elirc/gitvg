# M2 · Version restore is a no-op, and fixing it naively makes every document grow forever

**Rung:** mid · **Time:** 2 days · **Skills:** Yjs GC and tombstones, measuring growth, tests that assert the right thing, perf budgets (curriculum 12)

## Context
- "Restore" in the History panel (`apps/web/src/editor/VersionHistory.tsx`) calls
  `applyUpdate(ydoc, restoreAsUpdate(ydoc, old), "remote")` (`ProseMirrorView.tsx:49`). `restoreAsUpdate` is
  `packages/collab/src/history.ts:60-66`. Its test (`history.test.ts:79-98`) is named "restore … moves the doc FORWARD".
- `DocState.yUpdate` is one merged blob, re-encoded on every update (`ws.ts:79-99`). Deleted content becomes tombstones.
  Moving a block in the editor deletes and re-inserts the whole block.
- `perf:budget` (`budget.perf.test.ts`) builds a fresh 10k-block doc with no deletes or moves.

## Ticket
> **FOL-241** "Restore doesn't do anything. I clicked Restore on 'Before the rewrite' and the doc stayed the same."
> Fix restore so the document **looks like** the chosen version afterwards, for every collaborator, as a forward edit.
> Then make sure long-lived documents don't pay for it: add a budget that fails CI if a churned document's state or server
> cost per update grows beyond a threshold.

## Constraints
- Restore must be a **new** set of Yjs operations (collaborators converge; nothing is rewound). Concurrent edits made during the
  restore are merged, not discarded.
- **Don't** switch live docs to `gc: false` (read incident 003 first if you haven't).
- The restore must reach the server. Check what the `"remote"` origin does in `provider.ts:70`.
- Budget test: a synthetic doc (500 paragraphs, N block moves via delete + re-insert, M char edits). Record state bytes, cold-load
  ms and server per-update ms (encode + decode + extract, as `persistDocUpdate` does) at 2–3 churn levels. Set thresholds from
  measurements, with headroom, and say which machine you measured on.

## Definition of done
- A restore test that asserts the **content** after restore equals the old version's content, applied on two replicas that
  also made a concurrent edit.
- Restore works end to end (manual: two browser profiles).
- The budget test + a table of your measurements in the PR, with gc on vs off, to justify the rule.
- A one-paragraph design note: what's the cost of a restore on a big doc, and where does it run?

## Explain before touching
1. Run `restoreAsUpdate` on a doc where you deleted text after the snapshot. How many bytes does it return, and why? (Think:
   what is `encodeStateAsUpdate(old, currentSv)` when `old` ⊂ `current`?)
2. What does the existing restore test assert, and what's the assertion it's missing?
3. A CRDT-consistent restore can't "undelete" old items (their ids are already deleted everywhere). So what operations do
   produce "looks like v1"? What happens to comment anchors (`anchor.ts`) on the replaced text?
4. Why does `gc: false` make restore easier, and why is that the wrong trade for the live doc?
5. With gc **on**, does state still grow with churn? Predict, then measure.

Sealed answer: `training/_answers/ladder-M2.md`
