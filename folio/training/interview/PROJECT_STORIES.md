# Project stories (STAR): complete these **after** doing the work

Each story needs a number, a file and a mechanism. Delete the prompts once you've written your own words.

## 1 · Debugging: "The offline-first editor that didn't send offline edits" (ladder M1)
- **S:** Folio advertises offline editing. Every convergence test was green (56 in `packages/collab`).
- **T:** A user's offline paragraphs never reached collaborators. Find out why, and make it impossible to regress.
- **A:** *(yours)* How you found that the tests exercised Yjs rather than Folio's Provider/YRooms; the property test through the real classes that
  failed on its very first generated case; the two loss windows; the O(delta) fix (server `sync1`); why the server ships first.
- **R:** *(numbers)* 0/1 → 200/200 property runs; bytes per reconnect; stranded IndexedDB edits recovered on next open.

## 2 · Trade-off: "Version history vs. document growth" (ladder M2 + incident 003)
- A restore that was a 2-byte no-op, the tempting `gc:false` fix, and your measurements (206 KB → 393 KB; cold load 123–185 ms → 528–833 ms at
  2k moves) that ruled it out. What you chose instead (a forward restore via node diff, and block diffs for "what changed") and what it costs.

## 3 · Incident: "Every deploy took us down" (incident 004)
- The fix for a real bug (resending the full state on reconnect), a fixed 250 ms retry and the feedback loop. Your numbers: 0.04 KB → 274 KB per
  reconnect, and 4.5 → 43 ms server CPU per client. The postmortem's "trigger vs cause" distinction. The jittered backoff spec.

## 4 · Migration: "Shipping a new block type without letting old tabs delete it" (incident 005 + M3/S3)
- The y-prosemirror catch block that deletes unknown nodes, reproduced in Node without a browser. The expand/contract rollout for client
  bundles. The version handshake and close code 4426. How you protected unsynced local edits on refused clients.

## 5 · Agent-caught (or agent-caused) bug (agentic workflow / incident 001)
- Either: the adversarial reviewer caught the implementer sending O(document) bytes or testing with bare `Y.Doc`s; or incident 001, where a
  "perf" PR weakened the convergence assertion from `toBe` to a sorted-multiset compare, and how you'd set up review so a property-test
  change gets extra scrutiny. What you now check in every AI-written diff.
