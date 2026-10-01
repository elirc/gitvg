# Sealed: INC-004, reconnect storm from "resend everything" + a fast fixed retry

## Root cause
`finishSync` now sends `naiveReconnectPayload(doc)` (the **entire** local state, `encodeStateAsUpdate(doc)`) as one `update`
on every successful handshake, for every open document tab. After a restart, every client reconnects in the same ~250 ms window
(a fixed delay with no jitter) and uploads its full copy of the doc. The server must base64-decode, JSON-parse and `Y.applyUpdate`
each one on its single event loop (integrating a 200 KB+ update is real work even when it ends up a no-op). The loop stalls,
`/health` times out, the LB kills the instance, and every client reconnects again after 250 ms with the same payload. A **retry storm with
a heavy payload** is a positive feedback loop.

## Measured (2026-09-24, this laptop; 50 clients on a 206 KB churned doc, Provider ↔ `YRooms` in memory)
| | upstream per client per reconnect | server `handle` CPU per client |
|---|---|---|
| main | **0.04 KB** (`sync1` only) | **4.5 ms** |
| this branch | **274 KB** | **43 ms** |

At 2,000 clients: ~535 MB upstream and ~87 s of event-loop CPU for **one** reconnect wave. That's more than the 30 s health-check
budget, so the instance is killed mid-wave and the wave restarts. This matches the 410 MB/min ingress and 4 cycles.

## Why "harmless" is wrong
Idempotency makes duplicates **safe**, not **free**. The costs: client upload bandwidth (mobile), LB/ingress, base64 +
JSON (+33%), server CPU for decode + integrate, and GC pressure. Yjs already solves this: send only what the peer lacks,
computed from the peer's state vector. That's `diffReconnectPayload`, which `offline.ts` already exports and ADR-0009 §2 already mandates.

## Fix (the protocol half that was missing)
1. **Server sends `sync1` on join.** In `YRooms.join`, after registering the socket: `sendTo(socket, writeSyncStep1(room.doc))`.
   The client's existing `onMessage` answers `sync1` with `sync2 = diff(doc, serverSV)`, which is **only** the offline edits.
   `yroom.handle` already applies `sync2` (subject to `canEdit`).
2. **Don't detach the local relay during the handshake** (or queue local updates while `!synced` and flush them after). This closes
   the "typed during handshake" loss without any full-state send.
3. **Accept messages before `join` resolves** (buffer per socket in `ws.ts`, or await join before `ws.on('message')` and have the
   client retry `sync1` if no `sync2` arrives within N seconds).
4. Revert the `naiveReconnectPayload` send.

Verified: a fast-check property driving three Providers through `YRooms` with random edits, disconnects and pumps (200 runs) converges
with fixes 1+2. `main` fails on the first case (see ladder M1 answer for the harness).

## Reconnect policy (write it as a spec)
- Exponential backoff with **full jitter**: `delay = random(0, min(cap, base · 2^attempt))`, base 500 ms, cap 30 s. Reset the attempt
  counter only after the socket has stayed **synced** for 10 s (not on `open`).
- Close code 4001 "draining" (`yroom.ts:66-79`): reconnect at `random(0, 5 s)` so a drained instance's clients spread out.
- Close 1008 "forbidden": don't retry. Show "no access".
- `navigator.onLine === false`: wait for the `online` event instead of retrying.
- Server side: cap concurrent handshakes (a token bucket). Over the cap, close with 1013 "try again later", which the client treats as backoff.

## Tests that would have caught it
- A Provider test asserting **bytes sent on reconnect ≤ size of the offline delta + ε** (not "the server ends up with the text").
- A load test: 500 in-memory clients reconnect at once; assert server `handle` time p99 and total ingress.

## Postmortem (model)
- **Impact:** ~7.5 min full outage, repeated on the next deploy until reverted.
- **Trigger vs cause:** the deploy was only the trigger. The cause was the web release a day earlier that made each reconnect expensive and faster.
- **Detection gap:** no per-message-type ingress metric, and no load test for mass reconnect. The PR's test proved correctness only.
- **Action items:** fix the protocol (above), add jittered backoff, add an ingress-by-message-type dashboard, run a mass-reconnect load test in CI
  nightly, and cap `ws` `maxPayload` + apply `MAX_UPDATE_BYTES` in `handle` (review R13).
- Curriculum: `apprenticeship/curriculum/14-load-backpressure-timeouts.md` (retry storms) and `08-realtime-fanout.md` (reconnect/catch-up).
