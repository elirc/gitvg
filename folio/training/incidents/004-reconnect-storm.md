# INC-004 · "Every deploy now takes the API down for minutes"

**Branch:** `training/incidents/004-reconnect-storm` · **Severity:** Sev-1 (full outage after each deploy)

## Alert timeline (Tuesday)
```
14:02:00  deploy folio-api (rolling restart; no code change in apps/api this release)
14:02:03  ws_connections 2,140 → 0 → 2,090 within 2s
14:02:04  ws_ingress_bytes 180 KB/s → 410 MB/min
14:02:05  folio-api cpu 100% (single core pegged), event_loop_lag_p99 38s
14:02:40  LB health check /health timeouts → instance marked unhealthy → restarted
14:03:10  ws_connections 0 → 2,110 … same pattern, 3 more cycles
14:09:30  on-call scaled clients down by blocking /ws at the LB for 60 s, then re-enabled → recovered
```
Previous deploys (before Monday's web release) show a 2 s dip and nothing else.

Per-connection sample from the API debug log after reconnect (document `cl7-standup`, 206 KB state):
```
ws open  doc=cl7-standup  sock=s-8812
ws recv  sync1  48 B
ws send  sync2  61 B
ws recv  update 281,012 B      ← every reconnecting client
ws recv  update 44 B
```
Browser HAR from one user: the WS reconnects every ~250 ms while the API is unhealthy (`onclose` → 250 ms → new socket).

## Suspect PR `24df431` "fix(offline): push offline edits on reconnect; reconnect faster" (web release Monday)
```diff
--- a/packages/collab/src/provider.ts
+import { naiveReconnectPayload } from "./offline";
@@ private finishSync(): void {
     this.gapBuffer = [];
     this.synced = true;
+    // Push anything we have that the server may not: edits made while offline (or typed during the
+    // handshake) never went through the live relay. Yjs merges are idempotent, so re-sending what the
+    // server already has is harmless.
+    this.transport.send(writeUpdate(naiveReconnectPayload(this.doc)));
     this.attachLocal();
--- a/apps/web/src/editor/collab.ts
-      if (!closed) setTimeout(connect, 1000); // naive reconnect (Provider re-syncs on reopen)
+      if (!closed) setTimeout(connect, 250); // reconnect quickly; the Provider re-syncs and pushes offline edits
```
The PR fixed a real bug (offline edits never reached the server) and added a passing test for it.

## Your job
1. Quantify it: bytes sent upstream and server CPU per reconnecting client, `main` vs this branch, for one realistic
   document. Then scale to 2,000 clients. (A Provider↔YRooms harness with an in-memory socket is enough.)
2. Explain the feedback loop from the timeline: why did one deploy become four outages?
3. "Re-sending what the server already has is harmless" is true for **correctness**. Which resources does it cost, and where?
4. Fix it so offline edits still reach the server, with O(delta) bytes per reconnect. The protocol doc
   (`docs/sync-protocol.md`) already describes the missing half.
5. Fix the reconnect policy too. Specify it: base, cap, jitter, and what happens on close code 4001 ("draining").

Sealed answer: `training/_answers/incident-004.md`
