# M4 · Conflict UX for the things a CRDT can't merge well

**Rung:** mid · **Time:** 2–3 days · **Skills:** optimistic concurrency on REST, intent vs convergence, accessible notifications (curriculum 11), API compatibility

## Context
ADR-0009 §3 says "no merge-conflict UI, because there are no conflicts". That holds for concurrent *text inserts*. It doesn't hold for:
- **Document title**: `PATCH /api/nodes/:id { title }` (`apps/api/src/routes/nodes.ts:60-66`) overwrites unconditionally. The tree
  (`apps/web/src/Tree.tsx:61-63`) sends it with no version, and it fails outright when offline.
- **Scalar attributes inside the doc**: `todo_item.checked`, `heading.level`, `image.alt` are Yjs map entries. Concurrent writes resolve by
  higher `clientID` (ladder J2 scenario 2), not by time.
- **Edits inside a block someone else deleted** vanish (J2 scenario 1).

## Ticket
> **FOL-266** Two PMs renamed the same spec within a minute: "Q3 Plan – FINAL" and "Q3 Plan (draft 4)". One rename silently
> lost. Separately: "I fixed a typo in a paragraph while offline. When I reconnected, the paragraph was gone. Did I do that?"
> 1. Titles: no silent lost updates. A stale rename gets a conflict the user can resolve in one step.
> 2. Deleted-while-you-edited blocks: tell the affected user, and let them restore their text.
> 3. Write down (don't build) what you'd do about concurrent attribute writes.

## Constraints
- Titles: optimistic concurrency with a version (`Node.updatedAt` or a new `version Int`), via `If-Match` or a body field. Return
  **409** with the current value. Old clients that don't send a version must keep working for one release (log them).
- Titles offline: queue the rename locally and replay it on reconnect **with its base version**, so a stale replay conflicts instead of clobbering.
- Deleted-block notice: detect it on the client after a remote transaction. Use Yjs data (the transaction's delete set vs items this
  client authored since the last sync) to find it, not text heuristics. Announce via the J1 live region, and offer a "Restore my text" action that re-inserts
  your lost text as a **new** paragraph at the old position.
- Don't add a git-style merge dialog.

## Definition of done
- API test: two PATCHes with the same base version → one 200, one 409 with `{ current: { title, version } }`. A PATCH without a version → 200 + a deprecation log.
- Tree UI: the 409 shows "Renamed to 'X' by someone else · Keep theirs / Use mine", keyboard-operable, focus returns to the row.
- Collab: a unit test where B's text inside a block that A deleted triggers exactly one notice with B's lost text.
- A short design note for attributes (item 3).

## Explain before touching
1. Why is "last write wins" acceptable for `sortOrder` moves (`routes/nodes.ts:69-99`) but not for titles? Or isn't it?
2. What does `updatedAt` change on (`@updatedAt` in `schema.prisma`)? Is it a safe concurrency token, given that a move also bumps it?
3. How can a client tell, after a remote update, that *its own* un-synced insert was inside something that was deleted? Which Yjs APIs expose the delete set and item authorship?
4. For `todo_item.checked`, which is better: "last writer by time wins", "checked wins", or "show both"? Would a user ever notice the difference?
5. What must the API return so an **old** client (no version) and a **new** client can both rename during the rollout?

Sealed answer: `training/_answers/ladder-M4.md`
