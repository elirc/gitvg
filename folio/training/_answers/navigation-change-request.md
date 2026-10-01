# Sealed: CR-31 reference placement

**Data sources.** Content changes reach the server only through WS `update`/`sync2` messages handled in
`YRooms.handle` (`yroom.ts:101-128`) and applied to the room doc, whose `doc.on('update')` hook (`yroom.ts:46-49`) is the single
choke point. REST `PUT /api/docs/:id` (`routes/docs.ts`) still exists and writes the legacy `text` column. It isn't used by
the Yjs editor, but CR-31 must either ignore it deliberately or deprecate it. Say which.

**Placement.** A server-side projection, not CRDT content:
- Add `lastEditedAt DateTime?` and `lastEditedBy String?` to `DocState` (or `Node`, since the tree already selects from `Node`,
  `routes/nodes.ts:30`, so `Node` avoids a join). Additive nullable columns are safe with `db:push` (curriculum 07, expand step).
- Set it in the room's update hook, keyed by the **origin socket's** identity (`origin` is the socket in `handle`), **debounced**
  per doc (e.g. at most once every 10 s + a flush in `leave()`/`drain()`), in the same place that should also debounce
  `persistDocUpdate`. Use `new Date()` on the server, which gives server-arrival time as the PM asked. An offline edit gets its
  time when its `sync2`/update arrives.
- **Not** in the Y.Doc: a meta map would replicate to every client forever, conflict-merge by clientID (not by time),
  and write a durable update for every edit, i.e. an O(edits) side effect inside the document. **Not** in awareness: it's
  ephemeral and lost on disconnect.
- **Identity:** the server knows nothing about the user today. `member` is optional and never sent by the web app. Until
  auth lands, show only the time, or the awareness display name that the server relays but doesn't verify. Label it
  as unverified in the ticket. Don't invent authorship from Yjs `clientID` (see incident 002 for why ids aren't identities).

**Write rate.** Without a debounce: 40 writes/s per active doc on top of the existing per-keystroke upsert. With it: 1 per 10 s.
Crash inside the window: you lose at most one "last edited" timestamp. That's acceptable because it's a projection. Say so in the PR.

**Tests.**
- `yroom.test.ts`: an update from socket A sets `lastEditedBy=A` after the debounce (fake timers). A read-only `sync1`
  doesn't set it. A dropped unauthorized update (`canEdit=false`) doesn't set it.
- An offline scenario through Provider↔YRooms (ladder M1's harness): the timestamp is the reconnect time, not the typing time.
- The perf budget stays green, and add a server-side assertion: one update causes ≤ 1 DB write per debounce window.

**Must not change:** the no-echo relay (`origin` is used to skip the sender), and read-only viewers must never
bump `lastEdited`. Placing it in the client ("send lastEdited with each save") breaks the offline requirement and trusts
the client clock.
