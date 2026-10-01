# Sealed: S2 reference design

## Write path
- Table `doc_update(doc_id, seq bigserial, bytes bytea, created_at)` + `doc_snapshot(doc_id, upto_seq, bytes, created_at)`.
- In-room buffer: incoming updates are applied to the room doc immediately (so collaborators see them fast), and **appended** to a
  per-room buffer. Flush every 100–250 ms or 64 updates as **one** row (`Y.mergeUpdates(buffer)`) in one INSERT. The flush is awaited, and
  flushes are serialized per room (a promise chain), so there's no out-of-order write.
- **Ack:** add `{ type: "ack", upto: <client-sv> }` after the flush commits, or simply the server's state vector. The client (J1) shows "All changes
  synced" only after the ack covers its own clock. Crash window = one flush interval of *unacked* updates. Those are still in the client's
  Y.Doc + IDB and come back via the server `sync1` pull on reconnect (M1). That's why a 250 ms window is acceptable.
- Remove the full-state encode and text extraction from the socket path entirely.

## Read path
Cold join: `SELECT bytes FROM doc_snapshot … ORDER BY upto_seq DESC LIMIT 1` + `SELECT bytes FROM doc_update WHERE seq > upto_seq ORDER BY seq`.
Keep the tail ≤ 500 rows by snapshotting when `tail_rows > 500 OR tail_bytes > 256 KB`. For p95 < 300 ms at 2 MB, measure `applyUpdate` of the
snapshot on production-like hardware (this laptop: 206 KB churned state loads in 123–185 ms with toJSON).

## Compaction (worker, not the room)
`BEGIN; SELECT … WHERE doc_id=$1 AND seq <= $N` → `mergeUpdates([snapshot, ...rows])` → INSERT snapshot(upto_seq=N) → COMMIT. Delete
rows `<= N` in a later transaction, keeping one previous snapshot for a retention window. Live appends get `seq > N` and are unaffected.
Invariant test: the existing compacted ≡ replayed property (`history.test.ts`) plus "snapshot(N) + tail ≡ replay(all)" over random N.
Run compaction through a gc:true doc (`applyUpdate(new Y.Doc(), merged)` → `encodeStateAsUpdate`) so deleted content from old clients is dropped.
It's id-preserving and verified safe with stale offline clients (INC-003 answer).

## Tombstones
Compaction keeps id ranges (GC structs), so growth is bounded by *edit history structure*, not content. Measured: 51 KB → 576 KB after 10k moves.
Re-minting (new doc from JSON) removes that but breaks every client holding old ids: their next sync would re-insert the old content (duplicates).
Only do it with an **epoch**: `DocState.epoch++`, the server refuses clients with an old epoch (close 4410 "document reset"), and the client uploads its
unsynced edits as *text* (not as Yjs updates) via a recovery endpoint before discarding its old IDB. That's rare, and it's operator-triggered for pathological docs only.

## Versions
Auto-checkpoint = a pointer to a snapshot row (`upto_seq`), not a copy. Named versions pin their snapshot from deletion. "View as of" = materialize
the snapshot, and diff blocks by `blockId` (INC-003 answer). Retention: hourly for 7 days, daily for 90 days, named forever.

## Projections
Flush commits → `INSERT INTO outbox(doc_id, upto_seq)` in the same transaction → a worker debounces per doc (2 s) and updates `searchText`/`lastEditedAt`.
Idempotent by `upto_seq` (curriculum 01/02; the portfolio has plenty of outbox practice, so reference it rather than re-deriving).

## Numbers to report from the spike
Per-update server cost: today O(state) (29 ms → 1 s). Proposed: O(update) apply + an amortized flush (expect < 1 ms/update + ~5 ms per flush).
Cold join at 3 sizes. Log growth per active hour.

## Answers
1. There's no ack at all. Clients can't know what's durable. Add one (above).
2. `mergeUpdates` keeps every id and just re-encodes, so any client's state vector still makes sense against it. Rebuilding from JSON invents new ids for
   the same content.
3. Merging full states is commutative, so an out-of-order write of a full state loses nothing **if the next write merges instead of
   overwriting**. The harm comes from `upsert` *overwriting* with an older blob and then evicting the room. Fix with append-only rows or
   read-merge-write in a serialized chain.
