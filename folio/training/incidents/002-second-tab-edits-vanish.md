# INC-002 · "What I type in my second tab never shows up for anyone"

**Branch:** `training/incidents/002-second-tab-edits-vanish` · **Severity:** Sev-1 (silent loss of user content)

## Reports (3 tickets in 2 days, all after Monday's deploy of `7cfb4ff`)
- #5120: *"I keep the spec open on both monitors. Stuff I typed on the right screen is there on the right screen, but my
  teammate says it isn't in the doc, and the export doesn't have it either."*
- #5127: *"Two tabs of the same doc. We were both typing during standup notes. Half my lines are missing for everyone else."*
- #5133: *"Reloaded the tab and the paragraph I wrote is gone."* (1 of the 3 reporters)

Nobody reports problems with a **single** tab. Customer HAR from #5127, browser console:
```
(no errors)
```
Server: no 4xx/5xx, no WS closes with error codes. `update` messages from the affected sockets are received and
handled without exceptions (debug log added during triage; one user, two tabs):
```
10:02:14.301 ws update doc=cl9x… socket=s-17 bytes=41 handled=ok room_update_emitted=true  relayed_to=3
10:02:14.338 ws update doc=cl9x… socket=s-18 bytes=39 handled=ok room_update_emitted=false relayed_to=0
10:02:14.402 ws persist doc=cl9x… state_bytes=18231
```

## Suspect PR `7cfb4ff` "feat(collab): stable Yjs clientID per user (ADR-0014 §3, step 1)"
```diff
--- a/apps/web/src/editor/collab.ts
 export function createCollab(docId: string, user: PresenceUser): CollabSession {
   const ydoc = new Y.Doc();
+  // Stable authorship: every update this browser produces carries a clientID the server can recompute from
+  // the user id (ADR-0014 §3). Must be set before the first edit or IndexedDB load.
+  ydoc.clientID = clientIdForUser(user.id);
--- a/packages/collab/src/security.ts
+export function clientIdForUser(userId: string): number {
+  let h = 0x811c9dc5;
+  for (let i = 0; i < userId.length; i++) {
+    h ^= userId.charCodeAt(i);
+    h = Math.imul(h, 0x01000193);
+  }
+  return h >>> 0;
+}
```
Tests added: "same user → same id; different users → different ids; fits uint32". All green.
(`localUser()` in `collab.ts:36-46` persists `{id, name, color}` in `localStorage`.)

## Your job
1. Explain the second log line: a well-formed 39-byte update, handled without error, that changes nothing (`room_update_emitted=false`).
2. Reproduce it in a Node test: two client `Y.Doc`s for the same user, one teammate, and the server room (`YRooms`), with
   both tabs typing inside the same network round trip. Show which text survives where.
3. Why do single-tab users mostly not see it? What would make a single tab hit it too? (Think about IndexedDB and reloads.)
4. Fix it so ADR-0014 §3 (authorship verification) is still achievable. What *should* the server verify, if not a
   client-chosen number?
5. Postmortem, including why the unit tests passed.

Sealed answer: `training/_answers/incident-002.md`
