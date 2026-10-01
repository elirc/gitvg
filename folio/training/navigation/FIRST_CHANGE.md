# Before your first production change to Folio (1 page)

**1. Know which layer owns the truth.** Document content lives in the CRDT: the browser Y.Doc + IndexedDB, the
server room Y.Doc, and `DocState.yUpdate`. Everything else is a projection: `searchText` (`ws.ts:79-99`), export
(`routes/export.ts`), ProseMirror state. Title, tree position, ACLs and comments are **plain rows** with
last-write-wins semantics (`routes/nodes.ts`). Before you change a field, decide which world it lives in, because
"merge" means something completely different in each.

**2. A Yjs update is forever.** Once a client has emitted an update, it's in someone's IndexedDB. You can't
roll it back with a deploy or fix it with a SQL `UPDATE`. A bad struct, a bad `clientID`, or a node type the
other side doesn't know gets replicated, not rejected. So:
- Any change to `folioSchema` (`packages/editor/src/schema.ts`) is a **wire-format change**. Old browser tabs
  keep running the old schema for hours. y-prosemirror deletes Y elements that the local schema can't
  build (`node_modules/y-prosemirror/src/plugins/sync-plugin.js`, `createNodeFromYElement` catch block).
- Any change to `Y.Doc` options (`gc`, `clientID`) or to the Provider/YRooms handshake is a protocol change.
  Nothing in the protocol carries a version today (`packages/collab/src/protocol.ts:21-31`).

**3. Run the right tests, and know what they don't cover.**
```
pnpm install --frozen-lockfile        # the postinstall runs prisma generate; if api tests say
pnpm --filter @folio/db generate      # "@prisma/client did not initialize", run this
pnpm turbo run test                   # 195 tests; crdt-101 + collab property tests are the "sacred" ones
pnpm --filter @folio/collab test:convergence
```
The property tests prove **Yjs** converges. None of them drive Folio's own `Provider` ↔ `YRooms` across
disconnects (see ladder M1). If your change touches `provider.ts`, `yroom.ts`, `ws.ts` or `editor/collab.ts`,
you need a test that goes through those classes, not through bare `Y.Doc`s.

**4. Never weaken a convergence assertion.** If a fuzzer fails, it found a counterexample. Shrink it
(fast-check prints the seed and path) and turn it into a named example test. "Compare as a set", "sort
first" and "lower numRuns" are how divergence ships (incident 001).

**5. Check the hot path's cost against document size.** Each server-side `update` runs `encodeStateAsUpdate(doc)`,
a full decode, `extractPlainText` and an upsert (`ws.ts:79-99`). That's O(document) per keystroke. On a
500-block doc with 2k block moves and 5k edits, this measured about 200 ms of synchronous CPU per keystroke on this laptop.
The `perf:budget` gate only measures the **client** keystroke (`budget.perf.test.ts`).

**6. What's decorative?** Don't assume a module runs because it's exported and tested. Before you rely on
`safeApplyUpdate`, `setCanEdit`, `drain`, `DivergenceAlerter` or `restoreAsUpdate`, grep for callers in `apps/`.

**7. Local run.** `pnpm infra:up` (Postgres), `pnpm db:push && pnpm db:seed`, `pnpm dev`. The web app is on :5173,
the API and WS on :3001. The "🧪 crdt-101 lab" button (`apps/web/src/App.tsx:36`) toggles the toy CRDT lab. Two browser profiles (or one normal + one private window) give you
two independent IndexedDBs, which you need for any offline/merge experiment.
