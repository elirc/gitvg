# Sealed: J2 reference (outcomes verified 2026-09-24 with yjs 13.6.31)

## Observed outcomes (with `a.clientID = 1`, `b.clientID = 2` set before any edit)
| # | Outcome after heal (both replicas identical) | Intent preserved? |
|---|---|---|
| 1 | "Budget review" is gone **and so is B's " (Q3 numbers attached)"**. The doc is `Agenda` + todo list. | **No.** B's work vanished without a trace. |
| 2 | `checked: false`. The higher `clientID` (B = 2) wins the map conflict. | Only by accident. The winner is decided by random id, not by time or by person. |
| 3 | `Agenda — Monday (draft)`. Both kept, the lower `clientID` (A = 1) first. | Yes (both kept). The order is arbitrary but consistent. |

With random clientIDs, scenarios 2 and 3 flip from run to run. That's the flakiness trap: the test must set `clientID`
explicitly, or assert only order-independent properties (A equals B, both substrings present).

## Reference test (scenario 1)
```ts
import { describe, it, expect } from "vitest";
import * as Y from "yjs";
import { docFromProseMirrorJSON, proseMirrorJSONFromDoc } from "./ydoc";

const base = { type: "doc", content: [
  { type: "paragraph", content: [{ type: "text", text: "Agenda" }] },
  { type: "paragraph", content: [{ type: "text", text: "Budget review" }] },
  { type: "todo_list", content: [{ type: "todo_item", attrs: { checked: false },
      content: [{ type: "paragraph", content: [{ type: "text", text: "Book room" }] }] }] } ] };

function offlinePair() {
  const seed = Y.encodeStateAsUpdate(docFromProseMirrorJSON(base));
  const a = new Y.Doc(); a.clientID = 1; Y.applyUpdate(a, seed);
  const b = new Y.Doc(); b.clientID = 2; Y.applyUpdate(b, seed);
  return { a, b };
}
function heal(a: Y.Doc, b: Y.Doc) {
  const ua = Y.encodeStateAsUpdate(a), ub = Y.encodeStateAsUpdate(b);
  Y.applyUpdate(a, ub); Y.applyUpdate(b, ua);
}
const frag = (d: Y.Doc) => d.getXmlFragment("prosemirror");

it("a block deleted by one user takes the other user's concurrent edits inside it with it", () => {
  const { a, b } = offlinePair();
  frag(a).delete(1, 1);
  ((frag(b).get(1) as Y.XmlElement).get(0) as Y.XmlText).insert(13, " (Q3 numbers attached)");
  heal(a, b);
  expect(proseMirrorJSONFromDoc(a)).toEqual(proseMirrorJSONFromDoc(b));
  const text = JSON.stringify(proseMirrorJSONFromDoc(a));
  expect(text).not.toContain("Budget review");
  expect(text).not.toContain("Q3 numbers attached"); // B's work is lost. Documented, not endorsed (M4)
});
```
Scenario 2: `setAttribute("checked", true)` on A's todo_item, `false` on B's, heal → `getAttribute("checked") === false`.
Scenario 3: insert at offset 6 on both → `"Agenda — Monday (draft)"`.

## Explain-before-touching answers
2. Neither wall clock nor arrival order. Concurrent map writes resolve deterministically by **clientID** (the higher one
   wins), because every replica has to pick the same winner from replicated data only (same principle as INC-001).
3. The same tie-break by clientID. `new Y.Doc()` picks a random clientID, so the order flips between runs.
4. `Y.Text` has no nested structure. The loss in scenario 1 comes from *containment* (text inside a deleted element).
5. On reconnect, when the incoming delete set covers items that this client authored after the last sync, show "Your edits
   to a block someone deleted were removed · Restore". → M4.

## Rubric
Correct predictions aren't required. Writing them down **first** and reconciling them is. Deduct if the test is
nondeterministic, or if a surprising result was "fixed" by changing the assertion instead of documenting it.
