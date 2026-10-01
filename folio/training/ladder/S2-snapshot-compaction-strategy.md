# S2 · Design: persistence, snapshots and compaction for a CRDT that never forgets

**Rung:** senior · **Time:** 2 days (design doc + a measured spike) · **Skills:** write-path design, compaction invariants, crash safety, cost/latency trade-offs (curriculum 10, 12)

## Situation
Today every server-side update re-encodes the full document, decodes it again, extracts plain text and fires an unawaited upsert of the
whole blob (`apps/api/src/ws.ts:79-99`). Measured on this laptop, that's 29 ms/update on a fresh 500-block doc and about 1 s on a heavily edited
one (review R10). There's no update log, although the docs say "the log is the history" (`packages/collab/src/history.ts:6-9`). Versions are
manual copies of the blob (`routes/versions.ts:24-38`). Upserts can land out of order and fail silently (review R11). Tombstones grow with churn
even with GC on (M2). You own the storage design for the next two years.

## Write a design doc covering
1. **The write path.** What's durable when the server relays an update to other clients? Append-only log vs debounced snapshot vs both.
   Batch sizes, fsync/commit cadence, and the crash window. What the server may tell a client ("acked") and when.
2. **The read path.** A cold join = latest snapshot + log tail. Target: p95 cold join < 300 ms for docs up to 2 MB state. How do you keep the tail short?
3. **Compaction.** When and where it runs (in-room vs a worker), the invariant (compacted ≡ replayed, the repo already has this property
   test: `history.test.ts`), how to avoid racing live appends (seq ranges, `WHERE seq <= N`), and how to delete old log rows safely.
4. **Tombstone growth.** What compaction can and can't remove under Yjs (ids must survive for offline clients), and whether you'd ever
   re-mint a document. If so, the protocol for clients holding the old ids (read incident 003's answer only after writing yours).
5. **Versions and history.** Auto-checkpoints, retention, and the storage cost of "view as of" (INC-003 showed the cost of `gc:false`).
6. **Derived projections.** `searchText`, export and "last edited" (CR-31) move off the socket path: outbox/queue or LISTEN/NOTIFY?
7. **Numbers.** A spike that measures your write path's per-update cost at 3 document sizes vs today's.

## Constraints
- Postgres only (no S3 for v1), Yjs stays, offline clients may be up to 30 days stale.
- No data loss for updates the server acknowledged, under process crash.

## "Explain before touching" questions
1. What does "acknowledged" mean in Folio today? (Is there an ack message at all?) What would you add to the protocol?
2. Why is `Y.mergeUpdates` over the whole log safe to run while clients are offline, but "rebuild from the rendered JSON" isn't?
3. Out-of-order upserts of full state: are they actually harmful for a CRDT? When yes, when no?

Sealed answer: `training/_answers/ladder-S2.md`
