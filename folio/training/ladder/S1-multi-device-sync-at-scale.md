# S1 · Design: multi-device sync with real auth and presence, at 200k weekly users

**Rung:** senior · **Time:** 2–3 days (a design doc of ≤ 6 pages plus a spike) · **Skills:** stateful routing, authn/z on sockets, presence fan-out (curriculum 08), capacity math

## Situation
Folio is signing its first enterprise customer: 200k weekly active users, ~12k concurrent sockets at peak, 30% of users on
2+ devices (laptop + phone + a second tab), documents shared by up to 300 people (all-hands notes), p95 "keystroke visible to a
collaborator" < 250 ms in-region. Today: one Node process holds every room (`apps/api/src/yroom.ts`), there's no auth on the
socket (`ws.ts:35-51`, the web never sends `member`), awareness is relayed to everyone with no limits (`yroom.ts:124-127`), and the
client is one Y.Doc per tab with its own IndexedDB (`collab.ts:49-56`).

## Write a design doc covering
1. **Identity and authorization on the wire.** How a socket is authenticated (cookie? short-lived token in the URL? first
   message?), how edit rights are re-checked when ACLs change (`setCanEdit` exists but has no caller), and how a Yjs `clientID` relates
   to a user (read incident 002 first).
2. **Routing rooms across instances.** Where the authoritative Y.Doc for doc X lives when there are 12 API instances. Options: sticky
   by docId (consistent hashing at the LB), a room-owner lease in Redis/Postgres, or stateless relay + pub/sub. What happens when an
   instance dies with 3,000 live rooms, from the client's point of view?
3. **Multi-device for one user.** Same doc on laptop + phone + a second tab: separate clientIDs, a shared IndexedDB across tabs
   (`BroadcastChannel`?), and what "the user is present" means when 3 of their devices are.
4. **Presence at scale.** A 300-person doc where 80 are active: awareness message rate, batching (`batch.ts` exists client-side only),
   server-side coalescing, and a cap on visible cursors. Do the math: messages/s in and out of one room.
5. **Persistence** under this load (debounced snapshot + tail; see S2), and the per-update CPU budget (review R10's numbers).
6. **Capacity and failure math:** memory per room (measure: a 206 KB state doc in a Y.Doc takes how much heap?), rooms per instance,
   reconnect-storm protection (incident 004), and the drain procedure (`drain()` is not wired to SIGTERM today).
7. **Rollout** from today's single process without a big bang, and the **metrics** that tell you it's working.

## Constraints
- Stay on Yjs. No OT rewrite.
- Postgres stays the system of record. Redis is allowed.
- Every claim about current behaviour cites a file:line in this repo.

## "Explain before touching" questions
1. Which of today's bugs (review R1–R3) become *worse* with multiple instances, and which disappear?
2. Can two instances ever hold the same room at once? If yes, why is that survivable for a CRDT, and what does it cost?
3. What must be true for a client to reconnect to a *different* instance and lose nothing?

Sealed answer: `training/_answers/ladder-S1.md`
