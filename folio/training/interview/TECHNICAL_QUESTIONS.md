# 20 technical questions, all about Folio

Answer out loud or in writing before opening `training/_answers/interview-technical.md`.

## API and protocol design
1. Folio's wire protocol has `sync1`, `sync2`, `update`, `awareness` (`packages/collab/src/protocol.ts`). Walk through a reconnect after
   10 minutes offline, message by message, as the code on `main` does it and as it *should*.
2. `YRooms.handle` treats any message that isn't a sync message as awareness and relays it (`yroom.ts:107-127`). What does that mean for adding a new message type?
3. Titles are renamed through `PATCH /api/nodes/:id` with no version. Design the 409 contract so old and new clients can coexist.
4. Where would you put the protocol/schema version, and why there rather than in the first message?

## Data, CRDT and storage
5. Explain why `RGA.integrateInsert` may only read ids and origins. What went wrong when it also read `deleted` (incident 001)?
6. In Yjs, what is a tombstone after GC, and why can't Folio just delete old ids to shrink a document?
7. `restoreAsUpdate` returns 2 bytes for a real restore. Why? Design a restore that's a forward edit and keeps unchanged blocks' ids.
8. `DocState.yUpdate` is upserted fire-and-forget with the full state on every update. List every way that goes wrong.
9. Why is re-encoding a bloated doc through a `gc:true` Y.Doc safe for offline clients, while rebuilding it from PM-JSON is not?
10. Two concurrent cold joins create two rooms (`yroom.ts:40-52`). Fix it without a global lock.

## React and frontend
11. The status pill says "● online" when the socket opens. Design an honest sync status and say what's announced to screen readers and when.
12. Counting unsynced edits in React state from `doc.on('update')` makes typing slower. Why, and what do you do instead?
13. What makes a y-prosemirror client delete content it received from someone else?

## Testing
14. Folio's "chaos" property test never instantiates the Provider. Why does that matter, and what does a transport-level property test look like?
15. A fast-check property failed once in CI and passed on rerun. What do you do, and what don't you do?
16. Why do Yjs merge tests that use `new Y.Doc()` flake on ordering, and how do you make them deterministic?

## Security
17. `verifyUpdateAuthorship` rejects backspace. Explain, and say what authorship should be checked against.
18. Why is `ydoc.clientID = hash(userId)` both a correctness bug and a bad security primitive?

## Operations
19. Every deploy caused a reconnect storm (incident 004). Give the full reconnect policy and the server-side admission control.
20. Which three metrics would you add first to Folio's sync server, and which incident in this lab would each have detected?
