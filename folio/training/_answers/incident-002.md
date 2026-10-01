# Sealed: INC-002, Yjs clientID collision

## Root cause
A Yjs item's identity is `(clientID, clock)`, and each client's clock starts at 0 and counts its own insertions.
Uniqueness depends on **one Y.Doc instance per clientID**. The PR derives clientID from `user.id`, which comes from
`localStorage` and is shared by every tab in the browser profile. Two tabs are now two writers with the same clientID:
both mint `(X, 0..n)` for *different* content.

When tab 2's update reaches the server, the server already holds `(X, 0..n)` from tab 1. Yjs treats those structs
as **already known** and skips them (that's how idempotent re-delivery works). The update is handled with no change, so no
room `update` event fires (`room_update_emitted=false`) and nothing is relayed. Tab 2's text never exists
anywhere else. Tab 2 still shows it, because its own store has its own `(X, 0..n)`. The replicas
have **permanently diverged**, and no later sync repairs it, because state vectors say both sides are equal.

Yjs has a safety net: when a *remote* transaction changes the doc's own clientID state, it logs "Changed the client-id
because another client seems to be using it" and picks a new id. It only fires when the other tab's structs arrive
*before* this tab has written the same clock range. Concurrent typing inside one round trip beats it, and so does the reload
case: IndexedDB state loaded under the same id, with edits typed before it finishes loading.

## Verified reproduction (2026-09-24; Provider + YRooms in-memory, both tabs type before a pump)
```
stable=false → tab1, tab2, teammate, server: "[tab2 notes][tab1 notes]"   (converged)
stable=true  → tab1 "[tab1 notes]" · tab2 "[tab2 notes]" · teammate "[tab1 notes]" · server "[tab1 notes]"
```
Minimal version without the server:
```ts
it("two writers with one clientID diverge permanently", () => {
  const a = new Y.Doc(), b = new Y.Doc(); b.clientID = a.clientID; const server = new Y.Doc();
  a.getText("t").insert(0, "from tab A "); b.getText("t").insert(0, "from tab B ");
  Y.applyUpdate(server, Y.encodeStateAsUpdate(a)); Y.applyUpdate(server, Y.encodeStateAsUpdate(b));
  Y.applyUpdate(b, Y.encodeStateAsUpdate(server));
  expect(server.getText("t").toString()).toContain("from tab B"); // FAILS: server has only tab A's text
});
```

## Why the tests passed
They tested the *hash* (deterministic, distinct, in range), not the *invariant it breaks* ("a clientID is used by exactly
one live Y.Doc"). Determinism was the goal of the PR and exactly the bug.

## Fix
Revert the stable clientID. Authorship belongs to the **connection**, not to a number the client chooses:
- The server authenticates the socket (member/session) and records `clientID → member` **the first time it sees a clientID
  on that socket**. It rejects an update whose structs use a clientID already bound to a *different* member, or bound to
  another live socket (that would also catch a real collision). Random 32-bit clientIDs stay, as Yjs intends.
- If you need a stable per-user attribution in history, keep a server-side `clientID → member` table. Don't encode the
  user into the id.
- Note: `verifyUpdateAuthorship` as written rejects delete-only updates (review R9). Fix that before wiring it in:
  deletions carry no structs and have to be authorized by socket permission, not by struct authorship.

## Diagnostic path
"Applied but unchanged" plus "only multi-tab users" points to identity, not transport. Decode the two tabs' updates
(`Y.decodeUpdate`) and compare `structs[i].id`: same `client`, same `clock`, different content.

## Postmortem (model)
- **Impact:** silent, permanent loss of text typed in the second tab, from deploy to rollback. Not recoverable from the server.
  It **is** recoverable from the affected tab's IndexedDB if the tab hasn't been cleared. The action item is a support
  runbook: "don't reload; export from that tab".
- **Detection gap:** no telemetry for "update applied with zero state change" from a socket. That metric
  (`applied_noop_updates{doc}`) would have lit up within minutes.
- **Action items:** (1) remove the stable id. (2) add a multi-writer test to the Provider↔YRooms harness (ladder M1).
  (3) alert on no-op updates per socket. (4) an ADR amendment: "identity comes from the session; Yjs ids are storage keys".
