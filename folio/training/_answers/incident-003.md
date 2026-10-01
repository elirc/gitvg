# Sealed: INC-003, `gc: false` keeps every deleted block forever

## Root cause
With the default `gc: true`, when an item is deleted Yjs replaces its **content** with a tiny `GC` struct
(just an id range, merged with neighbours). The id survives, so ordering and concurrent references still work; the
payload doesn't. `gc: false` keeps the full content of every deleted item, because that's what `createDocFromSnapshot` needs
to rebuild old states.

y-prosemirror represents **moving a block** as delete + insert of the whole subtree (new `XmlElement` + new `XmlText`).
So every drag keeps a full dead copy of the block, and every deleted character keeps its content. The server room
(`yroom.ts`) now carries all of it. So do the persisted `yUpdate` and every `sync2` to a cold joiner. And the server's
per-update hot path is O(state size): `persistDocUpdate` encodes the full state, decodes it into a temp doc and extracts text
(`ws.ts:79-99`) synchronously on every keystroke. The "~20-40 byte markers" claim is true and beside the point: the cost
is in the document, not the marker.

## Measured (2026-09-24, this laptop; 500 paragraphs, synthetic churn; `vitest` probe)
| churn | gc | state | cold load (apply + toJSON) | server work per update (encode + decode + extract) |
|---|---|---|---|---|
| none | either | 51 KB | 18–21 ms | 29 ms |
| 2k moves + 5k edits | true | 206 KB | 123–185 ms | 208 ms |
| 2k moves + 5k edits | **false** | **393 KB** | **528–833 ms** | **790 ms** |
| 10k moves + 20k edits | true | 576 KB | 303–459 ms | 1,011 ms |
| 10k moves + 20k edits | **false** | **1,512 KB** | **4.9–7.0 s** | **7,925 ms** |

Two findings, not one. (1) The PR multiplies cost by 2–15×. (2) **Even on main (gc on), a churned doc costs ~1 s of
synchronous server CPU per keystroke.** The per-update full re-encode is its own latent incident (review R10).

## Why `perf:budget` missed it
`budget.perf.test.ts` measures the **client** keystroke on a freshly built 10k-block doc (no churn, no deletes) and the
size of the *incremental* update. Both are unaffected. A gate that would catch it: build a churned doc (moves + deletes)
and assert (a) `encodeStateAsUpdate(doc).byteLength` against a budget per visible KB, (b) cold-load time, and
(c) **server** work per update on that doc.

## Fix
1. Revert `HISTORY_DOC_OPTIONS` in the hot room and the client. Keep `gc: true` everywhere live.
2. "What changed since v3" without gc:false: versions already store full content snapshots (`VersionSnapshot.yState`).
   Materialize the two versions (`applyUpdate` into fresh docs → PM JSON) and diff **block by block using `blockId`**
   (`packages/editor/src/blockId.ts`), with a text diff inside changed blocks. Do this server-side on demand and cache it. The cost
   lands on the rare history view, not on every keystroke. If you truly need Yjs snapshot rendering, keep a separate
   **cold history doc** (`gc:false`) updated by a background job from the update stream, never loaded into the live room.
3. Shrinking already-bloated docs safely: **re-encode through a `gc: true` doc**. `applyUpdate(new Y.Doc(), bloated)` and
   then `encodeStateAsUpdate`. Verified: 393 KB → 206 KB (identical to gc-from-start). IDs are preserved, so an offline client
   still holding the bloated state plus a new edit syncs back fine: the edit is kept and the text is identical. **Don't** "rebuild from
   PM JSON" (`docFromProseMirrorJSON`): that mints new ids, and every offline client would merge its old copy in, doubling the content.
   Clients' IndexedDB shrinks when they next load with gc on (or clear the IDB key after a successful sync).
4. Separately (review R10): debounce `persistDocUpdate` (e.g. 2 s or 200 updates) and move text extraction off the socket path.

## Diagnostic path
Growth pinned to one deploy, only on high-churn docs, with the client IDB growing too → look for options that change *what is
retained*, not *what is sent*. Decode a bloated state: `Y.decodeUpdate(state).structs` has many `Item`s with `deleted` content
instead of `GC` structs.

## Postmortem action items
Gate on churned-doc state size and server work per update (not only client keystrokes). Add a per-doc `yUpdate` size metric with
a growth alert. ADR amendment: "live docs are gc:true. History fidelity lives in version snapshots or a cold history store."
