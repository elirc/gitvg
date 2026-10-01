# M1 · "Offline-first" edits never reach the server: fix the protocol, prove it with a system-level property test

**Rung:** mid · **Time:** 2 days · **Skills:** sync protocols, state vectors, property-based testing of *your* code (not the library's), race windows

## Context
Every convergence test in `packages/collab` proves that **Yjs** converges when you hand it all the updates
(`offline.convergence.test.ts`, `chaos.convergence.test.ts`, `splitbrain.convergence.test.ts`). None of them drives Folio's own
`Provider` (`packages/collab/src/provider.ts`) against Folio's own `YRooms` (`apps/api/src/yroom.ts`) with disconnects.
The product promise ("edit offline, reconnect, converge", ADR-0009) lives exactly in that untested seam.

## Ticket
> **FOL-230 (bug, P0)** Customer: *"I wrote two paragraphs on a flight. They're still on my laptop, but my co-author
> has never seen them, and the export doesn't have them."* Also seen: text typed in the first second after opening a doc
> sometimes never appears for others.
> Reproduce it, fix it, and add a **property test that drives Provider ↔ YRooms** with random edits, disconnects and message
> delivery, so this class of bug can't come back.

## Constraints
- The fix is O(delta): never send the full document state (see incident 004 for what that does).
- Keep the wire format backward-compatible for one release (old clients must still sync with the new server). Think about which
  side learns the new behaviour first.
- The property test runs in `pnpm --filter @folio/collab test` in under 30 s. Use an in-memory socket, not real WebSockets.
  (Importing `YRooms` into `packages/collab` would create a cycle: put the harness in `apps/api/src/` or move `YRooms` behind an interface.)
- Shrunk counterexamples become named example tests.

## Definition of done
- A failing test on `main` that shows the bug (write it first and keep the red run's output in the PR description).
- The fix, plus the property test (≥ 200 runs, 3 clients, steps: edit / disconnect / reconnect / deliver) asserting server +
  all clients converge after final delivery.
- `docs/sync-protocol.md` matches the code afterwards.
- A note in the PR on what happens to users who have **already** lost edits (their IndexedDB still has them). Does your fix
  recover them automatically on next open? Test that too.

## Explain before touching
1. Trace an edit typed while offline: keystroke → `doc.on('update')` → … Where exactly does it get dropped, and why does it
   never get another chance? Same question for an edit typed **between** `sync1` and `sync2`.
2. The protocol doc shows `sync1` "both, on connect". Which side doesn't send it? What does that imply for what the server learns?
3. After the gap, the client's *next* live update does reach the server. What does the server do with it, and what do other clients see?
4. What message sequence fixes this with O(delta) bytes? Which existing function already computes the payload?
5. Which other race in `ws.ts` can stop the handshake from ever starting? Is it in scope?
6. Why didn't `chaos.convergence.test.ts`, whose comment says it "proves OUR transport", catch any of this?

<details><summary>Hints</summary>

- `provider.ts:43-47` and `:68-73`. Grep `writeSyncStep1` in `apps/api`.
- `Y.Doc.store.pendingStructs` is where Yjs parks updates whose dependencies haven't arrived.
- fast-check `asyncProperty` + a scripted step array is enough, no scheduler library needed.
</details>

Sealed answer: `training/_answers/ladder-M1.md` · Agentic run of this ticket: `training/agentic/WORKFLOW.md`
