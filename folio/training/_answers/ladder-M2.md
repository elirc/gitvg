# Sealed: M2 reference

## Why restore is a no-op (verified)
`restoreAsUpdate(current, old)` returns `encodeStateAsUpdate(oldDoc, stateVector(current))`: "everything old has that current
lacks". A past version of the same doc is a **subset** of current (current has every old struct, plus more, plus deletions),
so the diff is empty. Probe: **2 bytes**, text unchanged ("v1 content + v2"). The test only asserts `doc` equals `peer` after
applying the same empty update to both, which is trivially true. 🤖 A test named after the behaviour it doesn't check.
Second bug: `ProseMirrorView.tsx:49` applies with origin `"remote"`, and the Provider relays only non-remote origins (`provider.ts:70`),
so even a correct restore would stay local.

## A correct forward restore
Materialize the old version and **replace the live content with new operations**:
```ts
import { updateYFragment, yXmlFragmentToProsemirrorJSON } from "y-prosemirror";
export function restoreForward(current: Y.Doc, oldState: Uint8Array): void {
  const old = new Y.Doc(); Y.applyUpdate(old, oldState);
  const pmOld = folioSchema.nodeFromJSON(yXmlFragmentToProsemirrorJSON(old.getXmlFragment(FRAGMENT)));
  current.transact(() => {
    // Minimal-diff: y-prosemirror's updateYFragment diffs node by node and only rewrites changed blocks,
    // so unchanged blocks keep their ids and their comment anchors.
    updateYFragment(current, current.getXmlFragment(FRAGMENT), pmOld, { mapping: new Map(), isOMark: new Map() });
  }, "restore"); // a LOCAL origin, so the Provider relays it
}
```
Verified (2026-09-24, probe): 3 paragraphs, v2 appended text to paragraph 2, restoreForward(v1) → text back to "v1 content",
a peer converges after receiving the delta, the untouched first paragraph **kept its Yjs id**, and 1 local (relayable) update was emitted.
The simplest acceptable version is `fragment.delete(0, len)` + insert the old content as new elements. It's correct and converges,
but it re-mints ids for everything, which orphans every comment anchor (they fall back to fuzzy match, `anchor.ts:59-72`) and
maximizes tombstones. The diffing version preserves unchanged blocks. Say which one you chose and why.
**Concurrent edits** during restore merge like any edit: text typed into a block that the restore replaces is lost (J2 scenario 1),
so show "Restored by X" in history and keep the pre-restore state as an automatic version (`kind: "auto"`), so restore is itself undoable.

Test (content, not equality):
```ts
const a = new Y.Doc(), b = new Y.Doc();
seedParagraph(a, "v1 content"); const v1 = Y.encodeStateAsUpdate(a);
appendText(a, " — v2 additions"); Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
restoreForward(a, v1);                               // on A
Y.applyUpdate(b, Y.encodeStateAsUpdate(a, Y.encodeStateVector(b)));
expect(text(a)).toBe("v1 content"); expect(text(b)).toBe("v1 content");
```

## Growth measurements (2026-09-24, this laptop, 500 paragraphs)
| churn | gc | state | cold load | server work per update |
|---|---|---|---|---|
| none | on | 51 KB | 18–21 ms | 29 ms |
| 2k moves + 5k edits | on | 206 KB | 123–185 ms | 208 ms |
| 10k moves + 20k edits | on | 576 KB | 303–459 ms | ~1,010 ms |
| 10k moves + 20k edits | **off** | 1,512 KB | 4.9–7.0 s | ~7,900 ms |

Answer to Q5: **yes, even with GC on**. GC drops deleted *content* but keeps a struct per deleted id range. Block moves create
many non-adjacent ranges that can't merge. Growth is bounded by edit history, not by visible size. Mitigations: debounce server
persistence (the 1 s/keystroke is the per-update full re-encode, review R10). Measure churn-based growth per doc. Long-term:
snapshot/compaction strategy (S2). Re-minting a whole doc from JSON would reset tombstones but breaks every offline client (duplicates).

## Budget test shape
```ts
it("a churned 500-block doc stays within budget", () => {
  const doc = churned(500, { moves: 2000, edits: 5000 });
  const state = Y.encodeStateAsUpdate(doc);
  expect(state.byteLength).toBeLessThan(300 * 1024);          // measured 206 KB
  expect(time(() => load(state))).toBeLessThan(400);          // measured 123–185 ms; generous for CI noise
  expect(time(() => serverPerUpdate(doc))).toBeLessThan(400); // measured 208 ms. It FAILS on purpose once gc:false sneaks in (INC-003)
});
```
Note the honest weakness: wall-clock budgets on shared CI are noisy. Keep the **byte** assertion as the hard gate and the time
assertions generous (the same idea as the repo's own `budget.perf.test.ts:9-13`).

## Explain-before-touching answers (short)
1. 2 bytes: an empty update (no structs, empty delete set).
3. Delete the current content and insert the old content as new items (or the minimal node-level diff). Anchors on replaced text go
   through the fuzzy/orphan fallback.
4. `gc: false` keeps deleted content, so `Y.createDocFromSnapshot` can rebuild any past state. But every live doc then carries its
   entire deleted history in memory, on the wire and in the DB (incident 003).
