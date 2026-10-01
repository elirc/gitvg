# J1 · An honest, accessible sync status ("3 edits waiting to sync")

**Rung:** junior · **Time:** 1 day · **Skills:** state machines, live regions (curriculum 11), testing pure logic, not lying in UI

## Context
The only sync UI is a pill in `apps/web/src/Editor.tsx:39-41`: "● online" or "○ offline — editing locally, will merge".
`online` flips to `true` on socket `open` (`apps/web/src/editor/collab.ts:95-97`), **before** the handshake completes, so the
pill can say "online" while nothing is syncing. It's a plain `<span>`: screen-reader users never hear that they went offline.

## Ticket
> **FOL-212** As a writer on a flaky train connection, I want to see whether my edits are saved, waiting, or syncing,
> so I know if it's safe to close the laptop. Screen-reader users must hear the change to "offline" and back to "saved",
> but not every keystroke.

States to show: **Offline · N edits waiting** / **Syncing…** / **All changes synced** / **Can't sync (reload)** (sync hasn't finished 10 s after open).

## Constraints
- Put the state logic in a **pure** module (e.g. `packages/collab/src/syncStatus.ts`: a reducer over events `open`, `close`,
  `synced`, `localUpdate`, `tick(now)`), unit-tested in Node. `apps/web` has no test setup; don't add jsdom for this ticket.
- The Provider needs to expose "synced" (it has `isSynced`) and a way to observe it. Keep that change minimal.
- "N edits waiting" counts local Yjs updates emitted while offline or unsynced, and resets when a sync completes. It's a count of
  *changes*, not keystrokes-per-second spam.
- Accessibility: a live region that exists in the DOM **before** its text changes, `role="status"` (polite). Announce only on
  **state transitions**, never on count changes. Colour mustn't be the only signal.

## Definition of done
- Reducer + ≥ 6 unit tests (including: open without sync → still "Syncing…"; offline edits count up; sync resets to 0;
  10 s without sync → "Can't sync").
- Pill wired in `Editor.tsx`. Manual check with the keyboard + NVDA/VoiceOver, or with the DevTools accessibility tree: one announcement
  per transition. Write down what you heard.
- Screenshot of each state. `pnpm turbo run typecheck test` green.

## Explain before touching
1. Which events in `collab.ts` and `provider.ts` correspond to each state? Which one is missing today?
2. Why is "socket open" the wrong moment to show "online"? Name the code path where the socket is open but sync never finishes
   (hint: what does the server do with a message that arrives before `rooms.join` resolves?).
3. What's the difference between `aria-live` on an element that is re-mounted and one that stays mounted? Which will you use, and why?
4. If "N edits waiting" is shown but the edits never actually reach the server (see ladder M1), is your UI still lying? What would
   make "All changes synced" *true* rather than hopeful?
5. What will you **not** announce, and why?

<details><summary>Hints</summary>

- `doc.on('update', (u, origin) => …)` with `origin !== "remote"` is a local change.
- Curriculum 11 has the live-region rule and the lucasrouter toast incident that broke it.
</details>

Sealed answer: `training/_answers/ladder-J1.md`
