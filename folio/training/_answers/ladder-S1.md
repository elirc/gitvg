# Sealed: S1 reference design (what a strong doc contains)

## 1. Identity
- HTTP-only session cookie on the WS upgrade (same origin via a path proxy), or a 60-second single-use ticket from `POST /api/ws-ticket`
  in the query (avoids long-lived tokens in URLs and logs). Resolve the **member** at upgrade. Reject before `join`.
- Authorization: the effective role at join (`resolveMemberRole`, `apps/api/src/lib/permissions.ts:14-32`), cached per socket. ACL/share/membership
  changes publish `acl.changed{nodeSubtree}` (pub/sub). Instances holding sockets on affected docs call `setCanEdit`, or close with 4403 on revoke.
  Deletions are authorized by socket permission (a delete set carries no authorship; review R9).
- `clientID` stays random per Y.Doc. The server binds `clientID → member` on first sight per socket, and rejects a clientID already bound to a
  different member (it catches spoofing and INC-002-style collisions). Attribution is a server-side table, not an encoding.

## 2. Routing
Recommended: **a room owner per doc via consistent hashing on docId at the edge** (LB hash on the `doc` query param), plus a
**lease** in Redis (`SET room:{doc} instanceId NX PX 15000`, renewed) as a correctness backstop. A socket that lands on a non-owner is
proxied or redirected (close 4307 + owner hint). Pub/sub fallback: if two instances hold the room during rebalancing, they exchange updates over
Redis `room:{doc}` channels. A CRDT makes dual ownership **survivable** (both converge once they exchange `sync1`/`sync2`), at the cost of
duplicate persistence and CPU. Instance death: sockets close → clients back off with jitter → the LB rehashes to a new owner →
cold join loads snapshot + tail → the server's `sync1` pulls any client edits the dead instance hadn't persisted. **This only works
after M1** (today nothing pulls client state, so edits the dead instance hadn't persisted would stay stranded on clients).

## 3. Multi-device / multi-tab
Each tab = its own Y.Doc and clientID (never share). Tabs of one browser share IndexedDB (`y-indexeddb` handles concurrent writers per key).
Use a `BroadcastChannel` for cross-tab awareness to avoid N sockets per doc per browser; optionally one "leader tab" socket per doc (a Web Lock)
with the others syncing through it. Presence dedupes by **member**, not by clientID (`presentUsers` already dedupes by `user.id`). Show
"Ana (2 devices)".

## 4. Presence math (300 members, 80 active)
Client batching gives ≤ 1 awareness msg per frame, but cursors move ~5×/s when active. In: 80 × 5 = 400 msg/s. Naive fan-out out:
400 × 299 ≈ **120k msg/s** for one room. Mitigations: server-side coalescing per 100 ms tick (one merged awareness update per tick to each
socket: 10 msg/s × 300 = 3k msg/s), send cursors only to sockets viewing the same viewport region (optional), cap the number of rendered
cursors (nearest 20), and drop awareness for background tabs (`visibilitychange`). Awareness is never persisted.

## 5. Persistence
The S2 design: append updates to `doc_update` (docId, seq, bytes), debounce in memory, flush every 250 ms or 64 updates, snapshot every 1k updates or 1 MB,
and move text extraction to a worker. That removes today's O(doc) per keystroke (review R10: 208 ms per update at 206 KB on this laptop).

## 6. Capacity (show your measurement method)
Measure heap per room: `process.memoryUsage().heapUsed` before/after loading N copies of a 206 KB churned state. Expect a multiple of the
encoded size (Yjs structs are objects). Budget 60% of heap for rooms and evict idle rooms after 5 min with no sockets (persist first). Reconnect
storms: jittered backoff (INC-004), an admission token bucket per instance, and 1013 "try later". Wire `drain()` to SIGTERM with a hard
deadline, and make the LB stop routing new upgrades first.

## 7. Rollout and metrics
Phases: (0) M1 protocol fix + versioning (M3) on the single instance; (1) auth tickets; (2) a second instance behind hash routing with leases
in shadow mode (log ownership conflicts); (3) enable; (4) presence coalescing. Metrics: sockets by version, rooms per instance, handshake
p95, update apply p95, **no-op update rate** (catches ID collisions), pending-struct count per room (catches R1-class bugs), persist lag,
lease conflicts, awareness msgs/s per room. SLO: collaborator-visible keystroke p95 < 250 ms.

## Answers to the explain questions
1. Worse: R2 (early-message drop) and R3 (split cold joins) become cross-instance versions of themselves unless there's a lease. R1 (no pull)
   turns every instance failure into stranded edits. Disappears: nothing, by itself.
2. Yes, during rebalancing. It's survivable because both sides converge once they exchange state; the cost is double work and a window where
   collaborators on different owners don't see each other.
3. The new instance must pull the client's state (a server `sync1`), the client must keep its unsynced edits durably (IDB), and the server
   must have persisted everything it acknowledged. Today there are no acks. Say what "acknowledged" means in your design.
