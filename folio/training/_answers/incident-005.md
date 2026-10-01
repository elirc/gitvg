# Sealed: INC-005, old clients delete what their schema can't represent

## Root cause
Every browser renders the shared Y.XmlFragment with **its own bundled** `folioSchema`. When a remote update arrives,
y-prosemirror rebuilds ProseMirror nodes from Y elements (`createNodeFromYElement`, `y-prosemirror/src/plugins/sync-plugin.js`).
If `schema.node(el.nodeName, …)` throws (unknown node type `callout` on an old bundle), its catch block runs:
```js
} catch (e) {
  // an error occured while creating the node. This is probably a result of a concurrent action.
  el.doc.transact((transaction) => { el._item.delete(transaction) }, ySyncPluginKey)
```
It **deletes the Y element**, and that deletion is a normal local Yjs update. The Provider relays it (origin isn't
`"remote"`), and the server applies it and broadcasts it. Each stale tab that is open sends the same deletion (the 14-byte
updates are pure delete sets). The callout and its paragraphs are gone for everyone.

## Verified (2026-09-24, Node, no DOM)
```
new-schema doc: [paragraph, callout(paragraph), paragraph]
old client: yXmlFragmentToProseMirrorFragment(frag, oldSchema)
  → rendered 2 blocks; emitted an update: true (10 bytes)
server after applying it: ["paragraph","paragraph"]
```
(`yXmlFragmentToProseMirrorFragment` is exported and runs the same `createNodeFromYElement`. So even this "read-only
conversion" mutates the doc. Any server code that renders with a stale schema would do it too.)

## Why QA couldn't reproduce it
Everyone in QA loaded the new bundle. It takes **one** client with the previous bundle in the room, i.e. a tab opened
before 09:30 and never reloaded. Folio has no version handshake and no "reload required" prompt, so such tabs live for days.

## Next hour
1. **Stop the bleeding:** hide the slash item (feature flag or a hotfix release), so new callouts stop being created.
2. **Push old tabs to reload:** close their sockets from the server with an application close code and have
   the client reload on it. Old clients don't know the code yet, but they reconnect in 1 s and load… the *old cached bundle*
   unless `index.html` is `no-cache`. Check cache headers. The hard lesson: you can't fix an old client from the new client's code.
3. **Recover content:** the deleted callouts still exist in the Yjs history *as deleted items*, but with `gc: true` their content
   is GC'd on the server within the transaction. Sources, in order: the **author's IndexedDB** (`folio-<docId>`, if the author's
   tab hasn't synced the deletion yet), version snapshots (`VersionSnapshot.yState`) taken after the callout was created, and
   `DocState.text` exports. Re-insert as a **new** forward edit. Never rewind.

## Durable fix
- **Protocol version + schema version in the handshake** (`sync1` gains `{ proto, schema }`). The server knows the minimum
  compatible versions and closes older clients with a "reload required" code *before* they receive any update (ladder M3).
- **Expand/contract for clients** (curriculum 07, applied to bundles):
  release N teaches every client to *render and preserve* the new node, for example a generic `unknown_block` fallback
  that keeps its attributes and children, so old-but-not-too-old clients never throw. Release N+1 (after telemetry shows no
  clients older than N) turns on *creating* callouts.
- **Make unknown content non-destructive by construction:** add a catch-all node to `folioSchema` (e.g. `opaque_block`
  with `attrs: { originalType, originalAttrs }`). Old clients map unknown `nodeName`s onto it instead of failing. This needs
  a small patch or wrapper around the y-prosemirror binding. Test it with a fixture of "future" node types.
- **A test that would have failed:** "an old-schema client that receives a new-schema document emits no update".
  Run it in CI against the schema from the last released tag (`git show vX:packages/editor/src/schema.ts`).

## Postmortem (model)
- **Impact:** callouts (and their contents) deleted in shared docs whenever a pre-09:30 tab was open. Personal docs were unaffected.
- **Why it's subtle:** the destructive code is a library's error handler, triggered on *other people's* machines by *your*
  valid data. There was no error to alert on.
- **Action items:** version handshake (M3), a compat test against the previous release's schema, `index.html` no-cache,
  an "unknown block" fallback node, and the release checklist item "schema change = two-phase rollout".
