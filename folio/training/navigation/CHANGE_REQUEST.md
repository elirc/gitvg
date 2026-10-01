# Change request CR-31: "Last edited by … · 5 min ago" in the document tree

> **From:** PM, Docs · **Priority:** P2
> In the sidebar tree (`apps/web/src/Tree.tsx`), each doc should show who edited it last and when
> ("Heron · 5 min ago"). Folder rows show nothing. It must be right for edits made offline and synced later
> (show the time the edit **reached the server**, not the laptop clock). It can't make typing slower.

## Before any agent writes code, write this down (30 min)
1. **Where does the data come from?** List every path by which document content changes reach the server
   (look at `apps/api/src/ws.ts` and `apps/api/src/yroom.ts`; is REST `PUT /api/docs/:id` still live?).
2. **Where does it belong?** In the Y.Doc (a Y.Map "meta")? A new column on `Node` or `DocState`? The awareness channel?
   Justify it using "durable vs ephemeral" (`packages/collab/src/awareness.ts:8-16`) and "the CRDT is the source, the
   index is a projection" (`packages/collab/src/extractText.ts:8-13`).
3. **Who is "who"?** What identity does the server actually know about a socket today? (`collab.ts:94` vs `ws.ts:35-51`.)
   What do you show until real auth exists?
4. **Write rate.** A burst of 40 keystrokes/s on one doc: how many DB writes does your design do? Where is the debounce and
   what does it cost if the process dies inside the window?
5. **Files, data changes, tests.** List the files you'd touch, the Prisma change (and whether `db:push` is safe on a
   live table; see curriculum 07), and the tests that prove (a) offline edits get the server-arrival time and (b) keystroke cost is unchanged.
6. **What must NOT change?** Name one existing behaviour this CR could break if placed wrong.

Sealed reference placement: `training/_answers/navigation-change-request.md`.
