# PROJECT_STORIES.md — Pulse (complete after doing the work)

Write 3-5 STAR stories (Situation/Task/Action/Result) grounded in what you actually did in this repo's
`training/` materials. Don't write these until after you've done the review + both incidents — they need to be
true, not imagined. Suggested prompts (pick 3-5, or write your own):

## 1. Debugging story (INC-001 or INC-002)
"Tell me about a time you diagnosed a production bug from limited evidence."
- Situation: what the alert/dashboard showed (quote the actual metrics from the incident brief).
- Task: what you were asked to find.
- Action: your diagnostic path — what you checked first and why, what ruled things in/out.
- Result: the fix, the regression test, what would have caught it earlier.

## 2. "I found a real bug in the codebase, not a planted one" story
Findings #1, #2, #3, or #4 in `training/_answers/review.md` are genuine, currently-unfixed issues in this
codebase (not incidents I planted) — the sequential per-event `await` in the ingest batch loop and the consumer's
identity-resolution loop, the unbounded caches, and the buffer that never time-flushes. Pick one, explain what you
found, why it matters, and how you'd fix it. This is the "agent-caught-bug" story format for an interview: you're
describing a real review finding, not a contrived exercise.

## 3. Trade-off story
Pulse made a real, documented trade-off: `packages/auth/src/resolver.ts`'s ~60s "undead key" window (a revoked
write key keeps working until its cache entry expires) in exchange for zero per-event DB round-trips on the
ingest hot path. Explain the trade-off in your own words, when you'd tighten it, and what "hot path" means as a
design constraint — use `apps/ingest/src/server.ts`'s stated p95 < 15ms target as the concrete number.

## 4. Migration/scale story
`docs/perf/load-report-pg-breaks.md` is a real load report proving Postgres crossed its own pre-written exit
criteria (ADR-0002) at 50M rows / 5,000 events/s, driving the PG → ClickHouse migration. Explain what "migrate on
evidence, not fashion" means using this report's three criteria (ingest pressure, query pain, operational harm) as
your structure. This is a strong system-design interview answer if you can reproduce the reasoning, not just the
conclusion.

## 5. Incident/postmortem story
Use the real (pre-existing, not planted) postmortem `docs/ops/postmortems/2026-07-consumer-stall.md`: a drill
that behaved exactly as designed, but surfaced a genuine telemetry gap (client-side SDK queue depth is invisible
server-side). Explain what makes this blameless-postmortem practice good, and what "a drill that finds nothing was
rehearsed, not run" means in your own words.
