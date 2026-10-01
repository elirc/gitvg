# Bazaar — B02 apprenticeship materials (DRILL tier)

Tier: **DRILL** — blind code review + 2 new caching incidents + a small interview kit. No ladder, no
navigation doc, no agentic-workflow exercise (those are LAB-tier only; see
`Desktop\opusorganize\apprenticeship\BATCH_PROMPT.md`).

## Spoiler warning — read this first

`docs/sprints/flaw-ledger.md` and every `docs/sprints/sprint-NN.md` are this repo's **own** answer key for
a different, already-solved set of planted flaws (5 ledgered flaws across S03–S13, all harvested). Don't
open them before doing the exercises below — they'd hand you both the review findings and the incident
causes for a different exercise set. They're fine to read *after* you're done here, and worth reading later
as a second worked example of "plant a flaw, harvest it N sprints later."

`docs/audits/sprint-12-audit.md` and `docs/performance/` are also written from the "already knows the
cause" side — same caution.

## Suggested order (~2.5–3.5 hours total)

1. **Review** (60 min) — `training/review/EXERCISE.md`. Do it cold, then compare with
   `training/review/COMPARE.md` against `training/_answers/review.md`.
2. **Incident 001** (45–60 min) — `training/incidents/001-storefront-cache-tag-mismatch.md`. Check out the
   branch, reproduce, diagnose, fix, write the test. Compare with
   `training/_answers/incidents/001-storefront-cache-tag-mismatch.md`.
3. **Incident 002** (45–60 min) — `training/incidents/002-personalized-price-shared-cache-key.md`. Same
   process. Compare with `training/_answers/incidents/002-personalized-price-shared-cache-key.md`.
4. **Interview kit** (20–30 min) — fill in `training/interview/PROJECT_STORIES.md` after finishing 1–3, then
   do `training/interview/TECHNICAL_QUESTIONS.md` closed-book.

## Why caching specifically

This batch targeted caching because it's the thinnest-drilled skill so far across the archive, not because
this repo's own ledgered flaws needed revisiting. Both flaw-ledger caching entries (#1 "no tag/dependency
tracking," #3 "no stampede protection") are already harvested (S06) — the two incidents here are
deliberately different mechanisms:

- **001** — tag tracking *exists*, but the read path and the invalidation path tag by different
  identifiers (handle vs. product id), so invalidation is a silent no-op. A cache key/tag *mismatch*, not
  an absent invalidation.
- **002** — a per-customer (personalized-pricing) value gets cached under a key built by a helper designed
  for shared/anonymous data, so one customer's price leaks to another depending on request timing. "Per-user
  data cached under a shared key," the third pattern named in this batch's brief, not previously present in
  this repo at all.

## Checking out an incident branch

```
git -C "C:\Users\Owner\Desktop\gitvg\bazaar" worktree add <somewhere> training/incidents/001-storefront-cache-tag-mismatch
```

Do the same for `002-personalized-price-shared-cache-key`. Don't check these branches out in the main
working tree — use a worktree so you don't disturb whatever you're doing on `main`.

## Existing learning-doc trees in this repo (verdicts)

- `docs/sprints/` (`flaw-ledger.md`, `00-workflow.md`, `sprint-01.md`…`sprint-15.md`) — **KEEP**, but
  flagged as a spoiler above. This is the repo's own curriculum/build log; genuinely good material once
  this batch's exercises are done. Don't merge or convert — it already stands alone.
- `docs/audits/sprint-12-audit.md` — **KEEP** (spoiler-flagged). A real worked performance audit; good
  second example once the reviewer has done this batch's own review cold.
- `docs/adr/`, `docs/postmortems/`, `docs/runbooks/`, `docs/security/` — **KEEP**. Didn't need touching for
  this batch; worth a first-change-onboarding pass if this project is ever promoted to LAB tier.
- `observability/` (`dashboards/`, `slo/`), `performance/`, `scripts/k6/` — **IGNORE for this batch**
  (out of scope for a DRILL-tier caching focus); candidate material for a future observability- or
  perf-focused LAB pass.

## Verification status

- Both incident branches are code-review-verified (traced every identifier by hand: read-side tag vs.
  invalidate-side tag in 001; every field `effectivePriceCents` depends on vs. every field
  `safeStorefrontCacheKey` reads in 002).
- **BUILD: UNVERIFIED (no deps installed).** This repo has no `node_modules` anywhere (root or workspace)
  and per the B02 rules only the gitjira-app agent may run `npm ci`; no other TS agent installs deps. Both
  new files typecheck by inspection against the existing `@bazaar/cache` and `@bazaar/db` type exports read
  directly from `packages/cache/src/index.ts` and `apps/api/src/catalog-service.ts`, but `tsc`/`vitest`
  were not actually run.
- The two new tests added alongside each incident (`storefront-cache.test.ts`,
  `personalized-storefront.test.ts`) are deliberately happy-path-only, matching how a real PR with this bug
  would have looked reasonable at review time — they do not themselves prove the fix; the regression tests
  in the sealed answers do.

## Skill links (for `apprenticeship\COMPETENCY_GRAPH.md` — not written here, reported to the orchestrator)

- caching (invalidation contract / key-vs-tag identity) → `training/incidents/001-storefront-cache-tag-mismatch.md`,
  `training/_answers/incidents/001-storefront-cache-tag-mismatch.md`, `training/interview/TECHNICAL_QUESTIONS.md` Q1, Q4, Q8
- caching (personalization / cache-key scope) → `training/incidents/002-personalized-price-shared-cache-key.md`,
  `training/_answers/incidents/002-personalized-price-shared-cache-key.md`, `training/interview/TECHNICAL_QUESTIONS.md` Q6, Q7, Q10
- caching (stampede protection, single-flight, stale-while-revalidate — already covered by this repo's own
  ledger, not re-taught here) → `packages/cache/src/index.ts` (`SingleFlight`, `ProtectedReadThroughCache`,
  `StaleWhileRevalidateCache`), referenced in `training/interview/TECHNICAL_QUESTIONS.md` Q2, Q3
- code review / "library built but never wired" smell → `training/review/EXERCISE.md`,
  `training/_answers/review.md` finding #1
- observability (silent-failure background refresh) → `training/_answers/review.md` finding #4
