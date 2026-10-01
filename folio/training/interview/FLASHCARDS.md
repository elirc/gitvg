# Flashcards (24): each tied to a file or incident in Folio

| # | Front | Back |
|---|---|---|
| 1 | What identifies a Yjs item? | `(clientID, clock)`. The clock counts per client. Two writers with one clientID collide silently (INC-002). |
| 2 | What may an RGA placement rule read? | Only replicated, immutable data: ids + origins. Reading `deleted` diverged replicas (INC-001, `rga.ts`). |
| 3 | Why keep tombstones? | Concurrent ops may reference a deleted element as their origin (`resurrection.test.ts`). |
| 4 | What does Yjs GC drop? | The content of deleted items. The id range stays as a GC struct. `gc:false` keeps the content (INC-003). |
| 5 | Moving a block in y-prosemirror is… | Delete + re-insert of the whole subtree, so each move adds tombstones. |
| 6 | Folio's server sends `sync1`? | No (main). So offline edits are never pulled (M1, review R1). |
| 7 | When is the Provider's local relay detached? | From `startSync` until `sync2`. Edits typed in that window are lost (`provider.ts:43-66`). |
| 8 | Message before `rooms.join` resolves? | Dropped. `handle` returns without `socketDoc` (review R2). |
| 9 | Two cold joins at once? | Two rooms. One socket goes deaf (review R3, `yroom.ts:40-52`). |
| 10 | `restoreAsUpdate` on main returns? | ~2 bytes (empty). Old ⊂ current. Plus the "remote" origin isn't relayed (M2). |
| 11 | Forward restore that keeps ids? | Materialize the old PM doc → `updateYFragment` in a local-origin transaction (M2, verified). |
| 12 | Server cost per update on main? | O(document): encode + decode + extract text + upsert (`ws.ts:79-99`); ~1 s on a churned doc (laptop). |
| 13 | Safe way to shrink a bloated doc? | Re-encode through a `gc:true` Y.Doc (ids kept). Never rebuild from JSON (duplicates). |
| 14 | "Idempotent" means "free"? | No. 274 KB and 43 ms per reconnecting client in INC-004. |
| 15 | Reconnect policy | Full-jitter exponential backoff, cap 30 s, reset after stable sync, no retry on 4426/1008. |
| 16 | Old tab meets unknown node type | y-prosemirror's catch deletes the Y element → relayed (INC-005). |
| 17 | Schema additions roll out how? | Expand (render/preserve) in N, create in N+1, gated by `minSchema` (M3/S3). |
| 18 | Where does the protocol version go? | In the WS URL, so the server can refuse before sending any bytes (M3). |
| 19 | Concurrent map (attribute) writes in Yjs | The higher clientID wins, not the later time (J2 scenario 2). |
| 20 | Deleted block vs concurrent edit inside it | Delete wins. The inner edit is lost (J2 scenario 1) → M4 notice. |
| 21 | Title conflicts | Outside the CRDT: optimistic concurrency with `version` + 409 (M4). |
| 22 | Why tests using `new Y.Doc()` flake | Random clientIDs decide tie-breaks. Set `clientID` explicitly (J2). |
| 23 | `verifyUpdateAuthorship` on backspace? | Returns false: a delete-only update has no structs (review R9). |
| 24 | What does `chaos.convergence.test.ts` actually test? | Yjs with bare docs, not Folio's transport (review R17). |
