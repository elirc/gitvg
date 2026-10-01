# Sealed: M4 reference

## Titles: optimistic concurrency
- Add `version Int @default(0)` to `Node` (additive, safe with `db:push`). Don't use `updatedAt`, because moves and child changes
  bump it too (`@updatedAt` fires on any update to the row), which would produce false conflicts after a move.
- `PATCH /api/nodes/:id { title, baseVersion? }`:
  `UPDATE "Node" SET title=$1, version=version+1 WHERE id=$2 AND version=$3` (Prisma: `updateMany` with `where: { id, version }`,
  check `count`). 0 rows → re-read → **409** `{ error: { code: "CONFLICT" }, current: { title, version } }`.
  No `baseVersion` → legacy path: unconditional update + `log.warn({ route: "rename", legacy: true })`, removed next release.
- Offline: the tree queues `{ nodeId, title, baseVersion }` in IndexedDB. On reconnect, it replays; a 409 surfaces the conflict UI.
  Collapse repeated renames to the last one (but keep the **first** base version: that's the state the user actually saw).
- UI: an inline banner in the row, "Renamed to “Q3 Plan (draft 4)” while you were away · Keep theirs · Use mine". Both
  buttons are `<button>`s. "Use mine" re-sends with the new base version. Announce via the permanently mounted `role="status"`
  region (J1). Focus returns to the row. Curriculum 11 rules 2–3.
- Q1: moves are LWW today too. Two concurrent moves of one node give "last one wins", which is usually acceptable
  (the user sees the result immediately in the tree), and a 409 on moves would be noise. Titles carry *content*; positions carry
  *arrangement*. A defensible split, as long as it's written down.

## Deleted-while-you-edited notice (Yjs mechanics)
On the client, subscribe with `doc.on('afterTransaction', tr => …)` for `tr.origin === "remote"` (the Provider's origin).
For each deleted item in `tr.deleteSet` (`Y.iterateDeletedStructs(tr, tr.deleteSet, item => …)`), check whether the item is
a `Y.XmlElement` whose subtree contains items with `id.client === doc.clientID` and `id.clock >= clockAtLastSync`. That's text
this client wrote since the last sync that has just been deleted by someone else. Collect that text **before** it's GC'd:
use `beforeTransaction`/`beforeObserverCalls`, or keep a small local cache of your own unsynced inserts keyed by id, filled from
local transactions. The cache is simpler and robust to GC. Offer "Restore my text": insert a new paragraph at the deleted block's former
position, resolved via a `Y.RelativePosition` captured when you edited, falling back to the end of the doc.
Test: J2 scenario 1 with a spy on the notice callback. Exactly one notice, and its payload is " (Q3 numbers attached)".

## Attributes (design note, item 3)
- `checked`: prefer a **domain rule over the clientID lottery**: store `checkedBy`/`checkedAt` next to it and render "✓ by Ana"; or
  model it as a counter/set (`checked` = true if any "check" op after the last "uncheck" op by time). Simplest honest option: keep LWW,
  but show "changed by X just now" when a remote write flips the value you last set. Users notice mostly when *their* change is reverted,
  so notify on that.
- `heading.level`, `image.alt`: LWW is fine. Show nothing.

## Compatibility (Q5)
The 409 response is new only for clients that send `baseVersion`. Old clients never get it. The response body keeps the old
fields (`{ id, title }`) and adds `version`, so it's additive.

## Rubric
Pass: version column (not updatedAt), a conditional update with a row count, a 409 contract, legacy clients handled, an accessible conflict UI.
Strong: an offline rename queue that keeps the first base version; deleted-block detection using `deleteSet` + own-client ids; says clearly which
merges stay LWW and why. Fail: a merge dialog for text, or conflict detection by comparing strings.
