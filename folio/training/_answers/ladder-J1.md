# Sealed: J1 reference

## Explain-before-touching answers
1. `ws.onopen` → "Syncing…". `Provider.finishSync` (sync2 applied) → "All changes synced". `ws.onclose` → "Offline". Local
   `doc.on('update')` with a non-remote origin while offline or unsynced → count++. **Missing today:** any observable
   "sync finished" signal. `Provider.isSynced` is a getter with no event, so add `onSynced(cb)` (or an `EventTarget`).
2. `open` only means TCP + the WS upgrade succeeded. The server can still drop the first `sync1` (review R2: `ws.ts:45-54` joins
   asynchronously while `handle` returns early without a `socketDoc`), and then `sync2` never arrives. Today's pill says "● online" forever.
3. A live region that mounts together with its text is often not announced (curriculum 11, rule 3). Keep one `<div role="status"
   aria-live="polite" aria-atomic="true">` permanently mounted and only change its text on a transition.
4. Yes. With R1 on main, the client counts to 0 on "synced" even though offline edits were never uploaded. The honest version compares
   state vectors: after the server's `sync1` (post-M1), `diffUpdate(doc, serverSV).byteLength > 2` means "you still have edits
   the server lacks". Until M1 lands, label it "Connected" rather than "All changes synced", and write that trade-off in the PR.
5. Count changes, "Syncing…" flashes shorter than ~1 s (debounce the transition to it), and presence. Announcing them is noise.

## Reference reducer (shape)
```ts
export type SyncView =
  | { kind: "offline"; waiting: number }
  | { kind: "syncing"; since: number; waiting: number }
  | { kind: "synced" }
  | { kind: "stuck" };
export type SyncEvent =
  | { t: "open"; now: number } | { t: "close" } | { t: "synced" } | { t: "local" } | { t: "tick"; now: number };
export function reduce(s: SyncView, e: SyncEvent): SyncView {
  switch (e.t) {
    case "close": return { kind: "offline", waiting: "waiting" in s ? s.waiting : 0 };
    case "open": return { kind: "syncing", since: e.now, waiting: "waiting" in s ? s.waiting : 0 };
    case "synced": return { kind: "synced" };
    case "local": return s.kind === "synced" ? s : { ...s, waiting: ("waiting" in s ? s.waiting : 0) + 1 } as SyncView;
    case "tick": return s.kind === "syncing" && e.now - s.since > 10_000 ? { kind: "stuck" } : s;
  }
}
export const announce = (prev: SyncView, next: SyncView) => prev.kind !== next.kind; // transitions only
```
Tests: (a) open → syncing; (b) open + 11 s tick → stuck; (c) close + 3 local → offline/3; (d) reopen keeps waiting=3; (e) synced →
synced, waiting gone; (f) `announce` is false for offline/3 → offline/4; (g) local while synced stays synced.

## Common mistakes
- Putting `aria-live` on the coloured pill that re-renders with a new `key`.
- Counting awareness updates as edits (awareness never touches the doc, `awareness.ts`).
- Counting in React state straight from `doc.on('update')`: this re-renders the editor shell on every keystroke (curriculum 12).
  Keep the count in the session object and publish only transitions and throttled counts.
