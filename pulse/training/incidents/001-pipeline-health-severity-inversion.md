# INC-001 — Consumer lag paged "degraded," not "critical," during a real backlog

**Branch:** `training/incidents/001-pipeline-health-severity-inversion` (commit `3f8b1a7`)
**Severity as reported:** SEV-2 (on-call under-paged for 40+ minutes during a genuine backlog)
**Status:** Open — assigned to you

## Alert as on-call saw it

```
[PagerDuty] Pulse / pipeline-health — DEGRADED
  reason: consumer lag 312000 ≥ 50000 (warn)
  fired: 2026-09-22 03:14 UTC
  ack'd: 2026-09-22 03:51 UTC  (on-call was mid-incident on an unrelated ticket, "degraded" didn't
                                 page their phone — only "critical" is configured to page after hours)
```

## Metrics excerpt (`pulse_stream_backlog`, 1-min samples)

```
03:00  8,200
03:04  41,000
03:08  118,000
03:12  240,000
03:14  312,000   <- alert fired here, status = "degraded"
03:20  401,000
03:28  455,000
03:36  470,000   <- backlog plateaus near max consumer throughput, still status = "degraded"
03:51  ...        <- on-call finally acks (from a different signal — customer support ticket
                      "my dashboard hasn't updated since 3am")
```

Per `docs/ops/dashboards/pipeline.json`, panel 2 thresholds are `warn: 50000, crit: 250000`. The backlog crossed
250,000 at approximately **03:11**, three minutes before the alert even fired, and stayed well above it for the
rest of the window. The alert text never said "critical," and the on-call paging policy (per
`docs/ops/runbooks.md`) only pages a human's phone after hours for `critical` — `degraded` posts to a Slack
channel nobody was watching at 3am.

## What on-call knew at ack time
- `pulse_dlq_depth` stayed flat at 0 the whole window — not a poison-pill problem (rules out one runbook branch
  immediately, same as the S15 drill postmortem describes).
- `pulse_insert_batch_ms` p95 was normal (180ms) — the consumer wasn't struggling to write, it just fell behind on
  read/process throughput.
- The reported status *string* was "degraded" the entire time, including well past the point backlog crossed the
  documented critical threshold.

## Suspect change (already merged to `main` before this incident)

```diff
-  if (s.consumerLag >= t.lagCrit) {
-    escalate("critical");
-    reasons.push(`consumer lag ${s.consumerLag} ≥ ${t.lagCrit} (critical)`);
-  } else if (s.consumerLag >= t.lagWarn) {
+  // Widened the warn band so on-call sees lag trending up before it's critical (S15 follow-up).
+  if (s.consumerLag >= t.lagWarn) {
     escalate("degraded");
     reasons.push(`consumer lag ${s.consumerLag} ≥ ${t.lagWarn} (warn)`);
+  } else if (s.consumerLag >= t.lagCrit) {
+    escalate("critical");
+    reasons.push(`consumer lag ${s.consumerLag} ≥ ${t.lagCrit} (critical)`);
   }
```
— `packages/shared/src/pipeline-health.ts`, commit `3f8b1a7`, "fix(observability): widen consumer-lag warn band
ahead of critical". PR description said it was a small, low-risk observability improvement following the S15
drill's telemetry-gap finding. It shipped without a reviewer re-running `pipeline-health.test.ts` against it.

## Your task
1. **Diagnose**: why did `pulse_stream_backlog` staying above `lagCrit` (250,000) for 40+ minutes never produce a
   `"critical"` status? Trace it in the function, don't guess from the diff alone.
2. **Reproduce**: write (or locate) the test that should have caught this before merge.
3. **Fix**: restore correct severity ordering — and make the ordering bug structurally harder to reintroduce, not
   just fix this one instance.
4. **Regression test**: the fix must fail on the buggy code and pass on your fix.
5. **Postmortem**: 1 paragraph — what let a change like this merge? (Hint: check whether the PR's own tests were
   run, and whether `pipeline-health.test.ts`'s existing case at `pipeline-health.test.ts:14` — lag at exactly
   `lagCrit` — would have caught this if it had been run.)

No hints beyond this file. Answer key: `training/_answers/001-pipeline-health-severity-inversion.md`.
