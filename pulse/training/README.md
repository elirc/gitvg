# Pulse — B02 apprenticeship materials (DRILL tier)

Pulse (PostHog/Mixpanel-style analytics platform: `apps/ingest`, `apps/consumer`, `apps/api`, `apps/jobs`,
`packages/insights`, `load/`) got the DRILL treatment: a blind code review + 2 new incidents, biased toward
ingestion throughput and observability (not the project's own ledgered flaws), plus a small interview kit.

## Spoilers — read `training/` first, avoid these until after
- `docs/sprints/flaw-ledger.md` — the project's own author-private answer key for its 5 planted-and-harvested
  design flaws (retry jitter, per-event enrichment, client timestamp trust, live-feed indexing, share-token
  expiry). None of `training/`'s exercises reuse these, but reading it will prime you for the review exercise.
- `docs/audits/sprint-13-audit.md` — likely discusses ledger flaw #1/#3/#5 harvest details; treat as spoiler too.
- `training/_answers/` (obviously) — everything in here is sealed. Don't open until you've written your own
  answer.

## Suggested order (~2.5-3.5 hours total)
1. **Review exercise** (~60-75 min) — `training/review/EXERCISE.md`. Read the 4 focus areas' files first
   (ingest/consumer/worker/identity, pipeline-health + dashboard + postmortem, rollup + sql-clickhouse + query-
   shape-audit), write your findings, then compare via `training/review/COMPARE.md` against
   `training/_answers/review.md`.
2. **INC-001** (~30-45 min) — `training/incidents/001-pipeline-health-severity-inversion.md`. Observability:
   a threshold-ladder reorder silently downgrades a critical consumer-lag backlog to "degraded," missing the
   after-hours page. Checkout the branch to inspect the diff; don't peek at `training/_answers/001-*.md` until
   you've written a diagnosis + fix + regression test.
3. **INC-002** (~30-45 min) — `training/incidents/002-rollup-eligibility-array-identity.md`. Ingestion/
   aggregation performance: a one-line "readability refactor" replaces a length check with a reference-equality
   comparison, silently disabling the daily-rollup fast path for ~70% of trend-query load (per this repo's own
   `docs/perf/query-shape-audit.md`). Same process: diagnose → fix → regression test → sealed answer.
4. **Interview kit** (~20-30 min) — `training/interview/TECHNICAL_QUESTIONS.md` (10 questions, answer in writing
   first, then check `training/_answers/TECHNICAL_QUESTIONS.md`), then `training/interview/PROJECT_STORIES.md`
   (write your STAR stories AFTER doing 1-3, using what actually happened).

## What was created
- `training/review/EXERCISE.md`, `training/review/COMPARE.md`
- `training/_answers/review.md` — 17 ranked findings (evidence-cited), majority perf/observability per the
  batch's bias, a few broader ones for completeness. 3 findings (sequential ingest XADD, sequential consumer
  identity-resolve, unbounded resolver caches, and the buffer that never time-flushes) are **real, currently
  unfixed issues in this codebase**, not planted — flagged explicitly in the answer key and in
  PROJECT_STORIES.md's story #2 as fair game for an "I found a real bug" interview story.
- `training/incidents/001-pipeline-health-severity-inversion.md` + `training/_answers/001-*.md`
  — branch `training/incidents/001-pipeline-health-severity-inversion`, commit `3f8b1a7`.
- `training/incidents/002-rollup-eligibility-array-identity.md` + `training/_answers/002-*.md`
  — branch `training/incidents/002-rollup-eligibility-array-identity`, commit `8188f38`.
- `training/interview/TECHNICAL_QUESTIONS.md` (10 Qs) + `training/_answers/TECHNICAL_QUESTIONS.md`
- `training/interview/PROJECT_STORIES.md` (5 prompts, learner completes after doing the work)

No `training/ladder/`, `training/navigation/`, or `training/agentic/` — those are LAB-tier phases (2, 4, 5's
agentic-workflow piece) and this project is DRILL (Phase 3 + a small interview kit only), per
`apprenticeship/B02_AGENT_BRIEF.md`.

## Verification status
- Both incident branches: code read carefully against their respective test files (`pipeline-health.test.ts`,
  `rollup.test.ts`), which already assert the exact behavior each bug breaks — traced by hand, not executed.
  **BUILD: UNVERIFIED (no deps installed)** — this is a Node/TS repo with no `node_modules` (gitignored, not
  present in the training environment), and per the B02 rules only the gitjira-app agent runs `npm ci`. No
  TypeScript compile or Vitest run was performed against either incident branch or the training materials.
- Main branch (`0b6d520`) left untouched; only `training/` is staged/committed there, via pathspec commit.
- Review findings are evidence-cited to real file:line as of `0b6d520` — verified by reading, not by running the
  app (no Docker/ClickHouse/Redis stack started, per the B02 rules against starting long-running servers).
