# Sealed: M3 reference

## Where the version travels
Put it in the **URL** (`/ws?doc=…&proto=2&schema=3`), because the server must decide *before* `rooms.join` sends a single document byte.
A first-message design has a window where the old client already received (and y-prosemirror already processed) an update.
Absent params = `proto=1, schema=1` (today's bundle). Also echo the versions inside the server's `sync1` for debugging.

## Policy (write into `docs/sync-protocol.md`)
- **Protocol**: additive = a new optional message type that old peers ignore (`isSyncMessage` returns false → treated as awareness
  and relayed, so be careful: define "unknown type → drop" first, *then* add types). Breaking = changed semantics of an existing
  message, a new required step (M1's server `sync1` is **additive for old clients**, because they already answer `sync1`).
- **Schema**: *any* new node type, mark or attribute an old client can't represent is **breaking for that client**, because y-prosemirror
  deletes or strips what it can't build (INC-005). Removing or renaming is breaking for new clients reading old docs. So every schema change is
  two-phase: release N **can render and preserve** (a fallback node/attr pass-through), release N+1 **creates**.
- **Support window**: N-1 for protocol and schema. The server refuses `< min` with close `4426` ("upgrade required").
  The minimum is raised only after the version metric shows < 0.5% of sockets below it for 7 days.

## Rollout timelines
- M1 handshake: ship the **server** first (it sends `sync1`; old clients reply with a diff → offline edits start flowing for old
  clients too), then ship the client change (stop detaching the relay).
- Callout: N = `schema 3` adds `callout` to the schema **plus** a generic unknown-block fallback, but no slash item. Wait until
  schema < 3 sockets are ~0, raise `minSchema=3` (old stragglers get 4426), then N+1 enables the slash item.

## The refused client's local edits
Refuse **before** join, so the client has received nothing new. Its IndexedDB still holds its unsynced edits. On reload, the new bundle
opens the same IDB (`folio-<docId>`, same key), runs the new handshake, and the server's `sync1` pulls the delta. Nothing is lost,
*provided* the IDB key and Yjs doc layout didn't change between versions. Add that as a policy rule. The client UI must not
auto-reload while it has waiting edits it can't sync (J1's counter): show a banner and let the user choose.

## Why the server can't filter per client
A Yjs update is a binary run of structs with causal references (origins, parents). Dropping the structs of a `callout` element breaks
references for its children and for later siblings whose origin points into it. The receiving doc would park them as pending forever,
and its state vector would lie about what it has. Filtering means re-encoding a *different document* per client. That's not a CRDT any more.

## Stale `index.html`
Serve `index.html` with `Cache-Control: no-cache` (hashed assets can be immutable). The 4426 handler uses `location.reload()` and a
cache-busting query as a fallback. Record the bundle version in the page (`<meta name="folio-build">`) so the version metric has ground truth.

## Tests (in `apps/api`)
`connect(no params)` → admitted, metric `proto=1`. `connect(schema=1)` with `minSchema=2` → closed 4426 before any `sync2`.
Client provider test: a 4426 close sets state "upgrade-required" and schedules **no** reconnect.

## Explain-before-touching answers (short)
1. Breaking: changing the `sync2` semantics, base64 → binary frames, renaming a node. Additive: a new ignored message type, a
   new optional query param, a new metric. A new node type is breaking for old y-prosemirror clients (they delete it).
4. See above: updates are causal byte streams, not JSON patches.
