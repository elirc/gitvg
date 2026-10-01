# M3 · Version the sync protocol so old and new clients can share a room safely

**Rung:** mid · **Time:** 2 days · **Skills:** API/wire compatibility, rollout order, N-1 compatibility (curriculum 07 applied to clients), close codes

## Context
The wire format is `SyncMessage | AwarenessMessage` JSON (`packages/collab/src/protocol.ts:21-31`) with no version field. The
document's grammar is `folioSchema` (`packages/editor/src/schema.ts`), bundled into every browser. Tabs stay open for days, and
`index.html` caching is whatever Vite + your CDN do. Nothing tells the server which bundle a socket is running.
Two things are about to change: ladder M1 changes the handshake (the server sends `sync1`), and product wants new block types.

## Ticket
> **FOL-252** Add protocol and schema versioning to the WS handshake. The server must be able to (a) refuse clients too old
> to be safe, with a message that makes the app reload, (b) keep serving N-1 clients during a rollout, and (c) tell us how many
> sockets are on each version. Document the compatibility policy in `docs/sync-protocol.md`.

## Constraints
- Old clients (today's bundle) don't send a version, so the server must treat "no version" as a known version, not as an error.
- Pick where the version travels: a query param on `/ws?doc=…&v=…`, a new first message, or a field on `sync1`.
  Justify it against *when* the server needs to know (before sending any document bytes?).
- Close with an application close code (4000–4999) and a reason. The client reacts **without** a reconnect loop (see incident 004).
- The policy covers both **protocol** changes (message shapes/semantics) and **schema** changes (node/mark/attr sets).
  They version independently.
- A metric (even a log line per connect) with the version distribution.

## Definition of done
- Server: version parsing + a `minProtocol`/`minSchema` gate in `ws.ts` / `yroom.ts`. The client sends its versions and
  handles close code `4426` ("upgrade required") by showing "Folio was updated · Reload" (accessible, no auto-reload while
  the user has unsynced edits).
- Tests: a no-version client is admitted as v1. A v1 client is refused when `minSchema=2`. A v2 client gets the new handshake.
  Closing with 4426 doesn't trigger a reconnect.
- `docs/sync-protocol.md` gains a "Compatibility" section: the rules for additive vs breaking changes, the rollout order, and how long N-1 is supported.
- A worked example: the rollout plan for the callout block (incident 005) under your policy.

## Explain before touching
1. List three changes that would be "breaking" for Folio's protocol and three that are "additive". Which one is adding a node type, and why is
   it breaking for a y-prosemirror client even though it's "additive" JSON?
2. Rollout order: server first or client first? Draw the timeline for M1's handshake change and for a schema addition.
3. When the server refuses an old client, what happens to that client's **unsynced local edits** (IndexedDB)? How do you not lose them?
4. Why can't the server just *filter* new node types out of updates it sends to old clients? (Think about what a Yjs update is.)
5. What stops an old cached `index.html` from reloading into the same old bundle?

Sealed answer: `training/_answers/ladder-M3.md`
