# Folio architecture, reconstructed from the code (with evidence)

Paths are relative to the repo root. Commit: `af51546` (main, sprint 15). Where the docs and the code disagree,
the code wins and the gap is flagged **[docs ≠ code]**.

## 1. System context
```
Browser (apps/web, Vite + React 18)                         API process (apps/api, Fastify 5 + ws 8)
  ProseMirror view ─ ySyncPlugin ─ Y.Doc ─ IndexedDB           REST  /api/*   (Prisma → Postgres)
                                    │                          WS    /ws?doc=<id>
                                    └── Provider ── JSON/base64 frames ──► YRooms: one Y.Doc per open doc
                                                                           └─ persistDocUpdate → DocState.yUpdate
```
- One API process holds every live document in memory (`apps/api/src/yroom.ts:25-56`). There is **no Redis and no
  second instance**. The `onPersist` comment "would also publish to Redis" (`yroom.ts:16-18`) describes future work.
- Postgres via Prisma (`packages/db/prisma/schema.prisma`). `DocState.yUpdate` is **one merged state blob per
  document**, overwritten on every change (`apps/api/src/ws.ts:79-99`). There is no update-log table.
  **[docs ≠ code]** `history.ts:6-9` and `Editor.tsx:200` say "the sync log IS the history", but no log is persisted.
- Auth doesn't exist in the web app. The client never sends `member=` (`apps/web/src/editor/collab.ts:94`), so
  `ws.ts:51` gives every socket `canEdit = true`.

## 2. Components
| Package | Role | Evidence |
|---|---|---|
| `packages/crdt-101` | Teaching RGA (plain text) + Lamport ids + fast-check fuzzer. Used only by the `/crdt101` lab page | `rga.ts`, `id.ts`, `apps/web/src/crdt101/Crdt101Lab.tsx` |
| `packages/collab` | Yjs wrappers: wire protocol, Provider, offline helpers, history/compaction, anchors, security, health, telemetry, backup | `src/index.ts` exports 14 modules |
| `packages/editor` | ProseMirror schema, commands, slash menu, export (MD/HTML), a11y helpers. DOM-free, so it's testable in Node | `schema.ts`, `commands.ts`, `export.ts` |
| `packages/shared` | Tree ordering (fractional keys), ACL inheritance, share links, search helpers | `order.ts`, `acl.ts` |
| `packages/db` | Prisma client + schema + seed | `prisma/schema.prisma` |
| `apps/api` | REST routes + WS gateway + rooms | `server.ts`, `ws.ts`, `yroom.ts` |
| `apps/web` | Tree, editor, comments/history/share panels | `Editor.tsx`, `editor/collab.ts`, `editor/ProseMirrorView.tsx` |

**Wired vs library-only.** Several S13–S15 modules are exported and unit-tested but **not called by the app**
(`grep -rn` over `apps/`): `safeApplyUpdate`, `verifyUpdateAuthorship`, `MAX_UPDATE_BYTES`, `convergenceHealth`,
`DivergenceAlerter`, `LatencyHistogram`, `RateCounter`, `backupDoc`/`restoreDoc`, `resolveAnchorWithFallback`,
`YRooms.drain()` (no SIGTERM handler in `apps/api/src/index.ts`) and `YRooms.setCanEdit()` (no ACL route calls it).
`docs/runbooks/sync-operations.md` tells on-call to use them.

## 3. Three request flows, file by file

### Flow A: open a document and start typing
1. `Editor.tsx` → `ProseMirrorView.tsx:40-93` `useEffect` → `createCollab(docId, user)` (`editor/collab.ts:48`).
2. `new Y.Doc()` + `IndexeddbPersistence('folio-<docId>')` (`collab.ts:49,56`). Local content appears when IDB loads.
3. `connect()` opens `ws://…/ws?doc=<id>` (`collab.ts:93-115`). On `open`: `setOnline(true)` and then the Provider's
   `startSync()` (`packages/collab/src/provider.ts:43-47`) **detaches the local relay** and sends `sync1(sv)`.
4. Server `ws.ts:32-60`: the `connection` handler starts an async IIFE (`memberRole` → `rooms.join`) and registers
   `ws.on('message')` straight away. `rooms.join` (`yroom.ts:38-56`) creates the room on first join, awaits
   `load(docId)` (`ws.ts:68-77`, which migrates legacy PM-JSON `text` if there's no `yUpdate`), then registers the socket.
5. `sync1` → `YRooms.handle` → `readSyncMessage` → reply `sync2(diff)` (`protocol.ts:70-79`).
6. Client `onMessage(sync2)` → `finishSync()` applies buffered gap updates, **then** attaches the local relay (`provider.ts:60-73`).
7. From then on, each keystroke → Yjs `update` → `writeUpdate` → server `handle` → `applyUpdate(origin=socket)` → the room's
   `doc.on('update')` → `persistDocUpdate(full state)` + broadcast to the other sockets (`yroom.ts:46-49`).

### Flow B: offline, then reconnect
- `ws.onclose` → `setOnline(false)` → `setTimeout(connect, 1000)`, a fixed delay with no jitter (`collab.ts:109-112`).
- While closed, the relay still runs but `wsSend` drops the frame (`collab.ts:69-71`). Edits live on in the Y.Doc + IDB.
- On reopen the handshake runs again: client `sync1` → server `sync2`. **The server never sends its own `sync1`**
  (grep `writeSyncStep1` in `apps/api`: no hit), so nothing on the wire carries the client's offline edits upstream.
  **[docs ≠ code]** `docs/sync-protocol.md` shows `sync1` "both, on connect".

### Flow C: save and restore a version
- "Save version" → `POST /api/docs/:id/versions` (`apps/api/src/routes/versions.ts:24-38`): copies the persisted
  `yUpdate` through `compact([one blob])` (a no-op merge) into `VersionSnapshot.yState`.
- "Restore" → `GET /api/versions/:id` → `restoreFromBase64` → `applyUpdate(ydoc, restoreAsUpdate(ydoc, old), "remote")`
  (`ProseMirrorView.tsx:49`, `packages/collab/src/history.ts:60-66`). Ladder M2 examines what this actually does.

## 4. Data model (Prisma)
`Workspace 1─* Member`, `Workspace 1─* Node` (self-relation tree, `sortOrder` fractional key, `type` doc|folder),
`Node 1─1 DocState {text (legacy PM-JSON / migration source), yUpdate Bytes?, searchText}`,
`Node 1─* VersionSnapshot {yState, seq, kind}`, `Node 1─* Comment {anchor = base64 Y.RelativePosition}`,
`Node 1─* Acl`, `Node 1─* ShareLink`. There's no migration folder: `db:push` only (`package.json` scripts).
Non-mergeable fields that live **outside** the CRDT: `Node.title` (REST `PATCH /api/nodes/:id`, `routes/nodes.ts:60-66`),
tree position (`/move`), comment `resolved`.

## 5. Dependency boundaries
- `editor` has no DOM dependency and no Yjs; `collab` depends on `editor` only for `folioSchema` (the migration in `ydoc.ts:25-28`).
- `apps/api` imports `@folio/collab` (protocol + rooms) and `@folio/editor` (export). The server never loads the
  ProseMirror *schema* against live docs. Only the browser does (y-prosemirror), and that matters for incident 005.
- Workspace packages are consumed as TS source (`"main": "./src/index.ts"`), so there's no build step between packages.

## 6. Test strategy (measured 2026-09-24, this laptop)
| Package | Tests | Kind |
|---|---|---|
| crdt-101 | 10 | examples + fast-check convergence (300 runs) + tombstone repro |
| collab | 56 | Yjs-level property tests (offline heal, chaos, compaction ≡ replay), provider gap test, perf budget |
| editor | 74 | schema/commands/export/a11y |
| shared | 41 | tree, ACL inheritance, ordering |
| storage | 6 | local storage adapter |
| api | 8 | `yroom` authz, `drain`, uploads, server boot. **Needs `prisma generate` first**: 2 suites fail to load without it |

Total **195 green**. Blind spot: no test drives `Provider` ↔ `YRooms` together with disconnects. The "chaos" property
(`chaos.convergence.test.ts:6-10`) says it "proves OUR transport" but only uses bare `Y.Doc`s. `apps/web` has zero
tests (`vitest run --passWithNoTests`).

## 7. Build and deploy
CI (`.github/workflows/ci.yml`): lint → `turbo typecheck test build` → `test:convergence` → `perf:budget`, with no services.
There's no Dockerfile, no deploy target and no metrics endpoint. `infra:up` runs `packages/db/docker-compose.yml` (Postgres).
