# Senior trade-offs in Folio: four "Why?" drills

For each drill, cover the **Choice** line with your hand, write down what you'd choose and why, then compare.
Each drill ends with a question the repo doesn't answer. Write your answer in `training/interview/PROJECT_STORIES.md`
material, because these make good interview answers.

---

## W1 · A hand-built Yjs provider instead of `y-websocket` (ADR-0007/0008, `packages/collab/src/provider.ts`)
- **Problem:** browsers need to sync a Y.Doc with the server over a socket, across reconnects.
- **Naive approach:** relay every update to everyone and hope reconnects are rare.
- **Where it fails:** lost updates in the reconnect gap, full-document resends, no auth hook.
- **Options:** A) `y-websocket` + its server. B) Hocuspocus (hooks for auth, persistence, Redis). C) a small custom provider + `YRooms`.
- **Trade-offs:** A/B are battle-tested, with both-sides `sync1`, awareness cleanup, backoff and auth hooks. C is
  readable and teachable, and every edge case is yours to own.
- **Choice:** C, "the transport must not be a black box" (`protocol.ts:5-8`).
- **Failure modes it bought:** the server never asks the client for its state (`sync1` is client-only); the local relay is
  detached during every handshake (`provider.ts:43-47`); reconnect is a fixed 1 s with no jitter (`collab.ts:111`);
  there's no protocol version. Each of these is solved in y-websocket.
- **How it's tested:** `provider.test.ts` covers one reordering case. There's no end-to-end Provider↔YRooms test.
- **How it's monitored:** it isn't (no metrics endpoint).
- **When to revisit:** the first time you need a second instance, auth, or a protocol change. That's now.
- **Your turn:** list three behaviours y-websocket has that this provider lacks, each with the Folio incident it would have prevented.

## W2 · One merged state blob per doc, overwritten on every change (`ws.ts:79-99`, `schema.prisma` DocState)
- **Problem:** persist a CRDT so a cold room can be rebuilt.
- **Naive approach:** append every update to a log table and replay it on load.
- **Where it fails:** load time grows with edit count (flaw #4, ADR-0011).
- **Options:** A) append-only update log + periodic snapshot + tail. B) overwrite one merged blob on each update.
  C) a debounced snapshot (every N updates or T seconds) + a short durable tail.
- **Trade-offs:** A gives real history and cheap writes, but needs compaction. B keeps load simple, but it's O(document)
  per keystroke, gives no history, and a failed or reordered fire-and-forget upsert can go back in time. C bounds both costs.
- **Choice:** B in the code. The docs describe A ("the update log is the history").
- **Failure modes:** the server spends CPU per keystroke in proportion to doc size; `.catch(() => {})` hides lost writes;
  two upserts of full state can land out of order (a later write finishes first).
- **Tested/monitored:** neither.
- **When to revisit:** now, together with ladder S2.
- **Your turn:** what's the smallest change that makes out-of-order upserts harmless without adding a log table? (Hint: CRDT merge is commutative.)

## W3 · "No conflict UI, because there are no conflicts" (ADR-0009 §3)
- **Problem:** offline edits reconnect. Do we ask the user anything?
- **Naive approach:** a git-style conflict dialog.
- **Where it fails:** it asks people to resolve what the CRDT already merged.
- **Options:** A) no UI at all. B) a "merged while you were away" view. C) targeted UX only where the merge rule
  destroys intent: a deleted block that someone edited, concurrent attribute writes (`todo_item.checked` is
  last-writer-wins by clientID), and fields outside the CRDT (`Node.title`, LWW over REST).
- **Choice:** A in the code (the status pill only). The ADR promises B, which isn't built.
- **Failure modes:** text typed into a block that someone else deleted offline disappears without a trace (verified,
  ladder J2 scenario 1). Two renames: the later request wins silently.
- **When to revisit:** ladder M4.
- **Your turn:** "convergence" and "intent preservation" are different guarantees. Give one Folio example of each.

## W4 · Server keeps an authoritative Y.Doc per document in process memory (`yroom.ts`)
- **Problem:** fan updates out to the collaborators on one document.
- **Options:** A) a stateless relay (server forwards bytes, clients hold truth). B) a stateful room per doc in one process (today).
  C) stateful rooms sharded by docId across N instances (consistent hashing or sticky routing), with a Redis/pubsub fallback.
- **Trade-offs:** A can't serve cold joiners, persist or authorize content. B is simple but has one process as a
  ceiling, needs drain on deploy, and suffers split rooms when two joins race on a cold doc (`yroom.ts:40-52`, verified: two
  `Y.Doc`s, one socket never hears the other). C scales, but routing, rebalancing and cross-instance convergence become your problem.
- **Choice:** B.
- **When to revisit:** ladder S1 (multi-device sync at scale).
- **Your turn:** under C, what must happen when an instance dies holding 3,000 live rooms? Walk through it from the client's view.
