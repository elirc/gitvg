# Sealed: model answers to the 20 technical questions (short form; the depth lives in the linked answers)

1. **Main:** open → client `sync1(sv)` (relay detached) → server `sync2(delta for client)` → client applies, attaches relay. The client's
   offline edits are never sent, because nothing asks for them. **Should:** the server also sends `sync1(serverSv)` on join, the client answers
   `sync2(diff)`, and the relay stays attached through the handshake. O(delta) both ways. → M1.
2. Unknown types get broadcast to everyone as if they were awareness (unauthenticated, unbounded). Before adding types: define "unknown → drop",
   ship that, then add types. → M3.
3. `baseVersion` optional in the body. With it: a conditional update on `version`, 409 + `current`. Without it: the legacy unconditional path + a log line,
   removed next release. The response is additive. → M4.
4. In the WS URL, so the server can refuse before sending any document bytes (an old y-prosemirror client can destroy content on its
   first render). → M3.
5. The placement rule must be a pure function of replicated, immutable data. `deleted` depends on whether the delete has arrived yet, so
   replicas placed `c` differently (`bc` vs `cb`). → INC-001.
6. After GC, a deleted item's content is gone, but its id range remains (a GC struct) so ordering and concurrent references still resolve.
   Removing ids would make old clients' origins dangle → pending forever, or duplicate re-insertion. → M2/S2.
7. An old state is a subset of the current one, so "what old has that current lacks" is empty. Forward restore: materialize the old version as PM, then
   `updateYFragment` the live fragment in a local-origin transaction (verified: text restored, peer converges, the unchanged block kept its id). → M2.
8. O(doc) CPU per keystroke (29 ms → ~1 s measured), out-of-order overwrite with an older blob, silent failure via `.catch(() => {})`,
   no ack to clients, and the room evicted after a failed write. → review R10/R11, S2.
9. Re-encoding keeps every id (just drops the content of deleted items), so clients' state vectors and origins still resolve. JSON rebuild mints new
   ids for the same text, and every old client's copy then merges in as duplicates. → INC-003.
10. Store the *promise* of the room in the map before awaiting load (`rooms.set(docId, loadingPromise)`), and have every joiner await the same promise.
    Clean up on load failure. → review R3.
11. The states offline/syncing/synced/stuck from a pure reducer; a permanently mounted `role=status` polite region; announce transitions only; "synced"
    only after an ack or a state-vector comparison. → J1.
12. Every keystroke would set state in the editor shell, causing a re-render per update. Keep counts outside React and publish transitions/throttled
    counts (curriculum 12).
13. Its bundled schema can't build a node or attribute, so y-prosemirror's `createNodeFromYElement` catch deletes the Y element, which is a normal
    local update that gets relayed. → INC-005.
14. It proves Yjs converges, not that Folio delivers the updates. The real bugs are in delivery (handshake gaps, early messages). A transport property test
    drives real `Provider`s and `YRooms` over an in-memory socket with random edits/disconnects/deliveries. → M1.
15. Get the seed and path from the log, reproduce it deterministically, shrink it to a named example test, fix the code. Never lower `numRuns`, never weaken
    the assertion, never "rerun until green". → INC-001.
16. Random clientIDs decide concurrent tie-breaks. Set `doc.clientID` explicitly, or assert only order-independent properties. → J2.
17. A delete-only update has no structs, so the "all structs belong to X" check sees an empty set and returns false. Deletions have to be authorized
    by the socket's permission. Structs by a clientID bound server-side to the authenticated member. → review R9, INC-002.
18. Correctness: two tabs share one id → duplicate `(client, clock)` → silent permanent divergence. Security: it's still client-chosen, and anyone
    who knows the user id can compute it, so it proves nothing. Bind ids to authenticated sockets server-side. → INC-002.
19. Client: full-jitter exponential backoff (base 500 ms, cap 30 s), reset after 10 s synced, spread 4001 drains over 0–5 s, no retry on 1008/4426,
    wait for the `online` event. Server: an admission token bucket, 1013 "try later", `maxPayload`, O(delta) handshake. → INC-004.
20. (a) No-op updates per socket (INC-002). (b) Pending structs per room and handshake completion rate (M1/R1/R2). (c) Bytes in by message type +
    state size per doc (INC-003/004). Plus sockets by schema version (INC-005).
