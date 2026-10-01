# Sealed: model review of the Folio sync layer (main @ af51546)

✅ = proven by a test/script run on 2026-09-24 (the probe code is in the referenced answer files) · 🧠 = reasoned from code.
🤖 = a typical old-AI-generated smell.

## P0: data loss or corruption

**R1 ✅ Edits typed before the first handshake completes, or while offline, never reach the server.**
`provider.ts:43-47` detaches the local relay at every `startSync`, and `finishSync` (`:60-66`) only re-attaches it.
Updates emitted in between are never sent. The server never sends `sync1` (no `writeSyncStep1` in `apps/api`), so
the handshake only ever pulls. A system-level property test (Provider + YRooms, fast-check) fails on the **first**
generated case: one edit typed before the first pump. The fixed variant passed 200 runs. After the gap, every later
update from that client depends on missing structs, so the server holds it in `pendingStructs` (probe:
`pending: true`). **The user's text stays visible locally and in IndexedDB, so nobody notices until a teammate asks
"where's your section?"** This is the headline feature, and it's broken. → ladder M1, agentic workflow.

**R2 ✅ The first client's `sync1` is dropped while the room loads.** `ws.ts:45-52` joins inside an async IIFE, while
`ws.on('message')` (`:54`) is live straight away. `YRooms.handle` returns early when `socketDoc` isn't set yet
(`yroom.ts:102-103`). Probe: `sync1` sent during a 20 ms `load` got 0 replies. The client sends `sync1` once per `open`
and never retries, so that tab shows "● online" and never syncs. Likely whenever a doc is cold, and always once `member=` auth is used
(`memberRole` awaits the DB first).

**R3 ✅ Two concurrent cold joins create two rooms for one document.** `yroom.ts:40-52`: both joins see no room, both
await `load`, and the second `rooms.set` wins. Probe: `da === db` is false and `connectionCount` is 1. The first socket
sends into room 2 but isn't in room 2's socket set, so it never receives anyone's edits. 🤖 A check-then-act across an `await`.

**R4 ✅ Version restore does nothing.** `history.ts:60-66` returns `encodeStateAsUpdate(oldDoc, currentSv)`. An old
version is a *subset* of the current state, so the diff is empty (probe: 2 bytes, text unchanged). Even if it produced
bytes, `ProseMirrorView.tsx:49` applies it with origin `"remote"`, which the Provider's relay ignores
(`provider.ts:70`), so it would never reach the server. The test (`history.test.ts:79-98`) asserts only that doc and
peer are *equal*, never that the text went back to "v1 content". 🤖 A test without the assertion that matters. → M2.

**R5 🧠 Legacy-doc migration can duplicate content.** `loadDocUpdate` (`ws.ts:68-77`) seeds a *fresh* Y.Doc from PM-JSON
(random clientID) whenever `yUpdate` is null. Combined with R3 (two concurrent loads), or any client that seeded
its own copy, two independent seeds exist, and merging them doubles every paragraph. This is Yjs's documented
"never re-seed from JSON" rule. `prosemirrorToYDoc`'s own JSDoc warns about it.

## P1: wrong behaviour users will hit

**R6 ✅ Delete wins over concurrent edits inside the block, silently.** J2 scenario 1: A deletes "Budget review"
while B types "(Q3 numbers attached)" into it offline. After the heal, B's text is gone on both sides. No UI,
no log. ADR-0009 §3 says "no conflicts". → M4.

**R7 🧠 The status pill lies.** `collab.ts:95-97` sets `online=true` on socket `open`, before sync completes. It never
reflects "syncing" or "unsent edits". Combined with R1/R2, the UI says "● online" while nothing is syncing. It also isn't a live
region (`Editor.tsx:39-41`). → J1.

**R8 🧠 Every socket can edit.** The web client never sends `member=` (`collab.ts:94`), and `ws.ts:51` defaults
`canEdit` to `true` when there's no role. `setCanEdit` has no caller in `apps/`. The S13 "flaw #5 closed" claim holds only in
`yroom.test.ts`. (Authz is covered elsewhere in the portfolio. This is listed for completeness.)

**R9 ✅ `verifyUpdateAuthorship` rejects every pure deletion.** `security.ts:57-62` returns false when an update has
no structs, but a backspace update carries only a delete set. Probe: a delete-only update from the doc's own client → `false`.
If anyone wires this in as ADR-0014 §3 plans, backspace stops working. 🤖 A security helper that was only tested on inserts.

## P2: performance and operability

**R10 ✅ The server hot path is O(document) per keystroke.** `yroom.ts:47` → `persistDocUpdate` encodes the full state,
decodes it into a temp doc and extracts plain text (`ws.ts:79-99`) **synchronously for every update**. Probe (this laptop):
fresh 500-block doc 29 ms/keystroke; after 2k block moves + 5k edits, 208 ms; after 10k moves + 20k edits, about 1 s.
The `perf:budget` gate measures only the client side (`budget.perf.test.ts`). → M2, S2.

**R11 🧠 Fire-and-forget full-state upserts can land out of order and fail silently.** `ws.ts:91-99`: `void prisma…upsert`,
`.catch(() => {})`. Two in-flight upserts of full state have no ordering guarantee. If the older one commits last, the DB goes
back in time, and when the room empties (`leave`, `yroom.ts:137`) that older state is what the next join loads. Clients
won't *lose* data (their Y.Doc still has it) **only if** they can push it back, which R1 prevents.

**R12 🧠 Tombstones grow with no bound even with GC on.** Moving a block in y-prosemirror is delete + insert of the subtree.
Probe: 500 blocks, 51 KB → 576 KB state after 10k moves + 20k edits, cold load 17 ms → about 460 ms. There's no compaction
beyond `mergeUpdates` of a single blob (`versions.ts:31`, a no-op). → M2, S2, incident 003.

**R13 🧠 No limits on untrusted input.** `safeApplyUpdate`/`MAX_UPDATE_BYTES` exist but `YRooms.handle` uses
`readSyncMessage` directly. The `ws` server has the default 100 MiB `maxPayload`. Awareness payloads are relayed unbounded
and unauthenticated. JSON + base64 framing adds 33%.

**R14 🧠 A fixed 1 s reconnect with no jitter or backoff** (`collab.ts:111`). After a deploy, every client reconnects in the same
second. This is harmless only while reconnect is cheap. → incident 004.

**R15 🧠 There's no graceful shutdown.** `drain()` exists (`yroom.ts:66-79`) but `index.ts` has no SIGTERM handler. The
runbook §6 tells on-call to "call `YRooms.drain()`", which isn't possible from outside the process.

**R16 🧠 Ops features are library-only.** `convergenceHealth`, `DivergenceAlerter`, `LatencyHistogram`, `RateCounter`,
`backupDoc` have no caller and there's no metrics endpoint. The runbook §1-§2 alerts can't fire. 🤖 Docs describe operating a
system that doesn't exist.

## P2/P3: tests and documentation

**R17 ✅ The chaos property doesn't touch the transport.** `chaos.convergence.test.ts:6-10` claims to prove "OUR transport",
but it only exchanges bare `Y.Doc` updates. The same applies to `offline.convergence.test.ts` and the split-brain "drill". They re-prove Yjs.
The one real transport bug class (R1/R2) is untested. 🤖

**R18 🧠 The postmortem describes an event that didn't happen.** `docs/postmortems/split-brain-drill.md` has a timeline with two
instances, "T+40s monitor flips", "exchange update logs automatically". There's one process, no second instance and no
monitor wiring. The "drill" is a unit test with two `Y.Doc`s. 🤖 A fabricated operational record.

**R19 🧠 "The update log is the history" but no log is stored.** `history.ts:6-9`, `Editor.tsx:200`, ADR-0011. `DocState.yUpdate`
is one overwritten blob, and versions exist only when someone clicks "Save version". `reconstructAt` has no production input.

**R20 🧠 `sync-protocol.md` shows `sync1` "both, on connect"**, but the server never sends it. The doc describes the protocol
that would have prevented R1.

**R21 🧠 There's no protocol or schema version anywhere** (`protocol.ts:21-31`, `schema.ts`). The first schema change will
be applied by old tabs with the old schema, and y-prosemirror deletes elements it can't build. → incident 005, M3, S3.

**R22 🧠 Two api suites need `prisma generate`.** `server.test.ts` and `uploads.test.ts` fail to import on a fresh
checkout unless the postinstall generate ran. CI relies on it implicitly.

**R23 🧠 crdt-101 `integrateInsert` is O(n²)** (`indexOfId` for each element scanned, `rga.ts:117-133`). That's fine for a toy
and is what tempts the "optimization" in incident 001. The convergence fuzzer is the only thing standing guard.

## Ranking rationale
R1–R3 break the product's core promise (edits reach collaborators) in ordinary use. R4–R5 corrupt or silently no-op
history. R6–R9 are user-visible correctness gaps. R10–R16 decide whether this survives real documents and deploys.
R17–R21 are why nobody noticed: tests and docs that certify properties of Yjs, not of Folio.
