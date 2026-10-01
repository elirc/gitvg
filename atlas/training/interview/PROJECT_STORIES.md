# STAR stories from Atlas (fill these in *after* doing the work, with your own numbers)

Rules: every story names a file, a number and a decision you made. If you didn't do the exercise, you don't
tell the story.

## 1. Debugging — "It only returns 26 rows" (INC-001)
- **S:** payslip-history endpoint, p95 3.7 s on a 1.26M-row table.
- **T:** find the cause without guessing (a cache was being proposed).
- **A:** `pg_stat_statements` → `EXPLAIN (ANALYZE, BUFFERS)` → *___ your plan output ___* → the index you chose and why
  that column order → online build.
- **R:** p95 from ___ to ___. The guard you added: ___.
- **Follow-up to prepare:** "Why not just cache it?"

## 2. Trade-off — Keeping a v1 contract while shipping v3 (M3)
- **S:** v1/v2/v3 payslips, a sunset date, partners you don't control.
- **A:** golden contract tests first (show one that went red on INC-002's change), the frozen FX rate on the run, and
  strings for money in v3.
- **R:** ___. **The trade-off you'd defend:** ___.

## 3. Incident — A rollback that made it worse (INC-004)
- **S:** canary healthy, old revision 500ing, rollback to 40% errors.
- **A:** the compatibility matrix, the roll-forward decision, the migration linter test you wrote.
- **R:** ___. **What you changed in the runbook:** ___.

## 4. Migration / platform — Atlas to Azure Container Apps + Azure SQL (S1)
- **S:** a SQLite-by-default config, a Postgres-only migration set, an in-process dispatcher.
- **A:** fail-closed config, the provider-difference list (name 3), the dispatcher topology, the release classes.
- **R:** the drill result: rollback in ___ min.

## 5. Agent-caught / agent-introduced bug (agentic exercise on M2)
- **S:** the implementer agent reported "query count constant, all tests green".
- **A:** what your checklist caught (e.g. an edited golden test, or a stub still registered), and how you proved it.
- **R:** the reviewer's grade of your explanation: __/10. **What you'd now put in every agent prompt:** ___.
