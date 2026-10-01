# INC-003 · "Our biggest docs take seconds to open, and typing in them lags"

**Branch:** `training/incidents/003-big-docs-open-slowly` · **Severity:** Sev-2 (performance; grows every day)

## Alert
```
[warn]  folio-api  event_loop_lag_p99 > 500ms for 10m      (was 12ms last week)
[warn]  folio-api  ws_first_sync_ms p95 = 6.9s             (was 0.46s before the 09-02 deploy)
```
Grafana (per-document, top 3 by edit volume, all long-lived meeting-notes docs with many block moves):
```
doc            yUpdate bytes  (09-01 → 09-15)   cold join p95   CPU per update (server)
cl7-standup    590 KB → 1.55 MB                  0.46s → 6.9s    ~1.0s → ~7.9s
cl7-roadmap    210 KB → 402 KB                   0.18s → 0.83s   ~0.2s → ~0.8s
cl8-wiki-home   52 KB →  53 KB                   0.02s → 0.02s   flat
```
Small or rarely edited docs are unaffected. Clients' IndexedDB for `cl7-standup` grew too (DevTools → Application: 1.6 MB).
The CI perf gate is green: `perf:budget ✓ keystroke on 10k-block doc emits < 200 bytes; < 16 ms`.

## Timeline
- 09-02 deploy `ece7793` "feat(history): view a document as of a version (groundwork for 'what changed')". The UI isn't shipped yet.
- 09-03 onward, gradual growth. Nothing is pinned to one release other than that one.

## Suspect PR `ece7793`
```diff
--- a/packages/collab/src/history.ts
+export const HISTORY_DOC_OPTIONS = { gc: false } as const;
+export function versionMarker(doc: Y.Doc): Uint8Array { return Y.encodeSnapshot(Y.snapshot(doc)); }
+export function docAtVersion(doc: Y.Doc, marker: Uint8Array): Y.Doc {
+  return Y.createDocFromSnapshot(doc, Y.decodeSnapshot(marker));
+}
--- a/apps/api/src/yroom.ts
-      const doc = new Y.Doc();
+      // Keep deleted content so versions can be viewed as-of (history.ts: docAtVersion).
+      const doc = new Y.Doc(HISTORY_DOC_OPTIONS);
--- a/apps/web/src/editor/collab.ts
-  const ydoc = new Y.Doc();
+  const ydoc = new Y.Doc(HISTORY_DOC_OPTIONS); // same options as the server room, so snapshots line up
```
PR description: *"Markers are ~20-40 bytes, so the versions table stays small."*

## Your job
1. Explain the growth: what exactly is in the 1.55 MB that wasn't there before, and why it's worst for docs with many block **moves**
   (read how y-prosemirror represents a moved block).
2. Measure it. Build a synthetic doc (500 blocks; N block moves; M character edits) with and without the PR's option, and report
   state size, cold-load time and the server's per-update work (`ws.ts:79-99`). Use your laptop and say so.
3. Why didn't `perf:budget` catch it? What would a gate that *would* catch it measure?
4. The feature need is real. Propose a design for "what changed since v3" that doesn't make every document grow without bound.
5. Existing docs are already bloated. How do you shrink them **without breaking clients that are offline right now**?

Sealed answer: `training/_answers/incident-003.md`
