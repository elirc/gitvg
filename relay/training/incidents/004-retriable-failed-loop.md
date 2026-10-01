# Incident 004: "Run history table +3.1 M rows overnight, and three runs that never end"

**Branch:** `training/incidents/004-retriable-failed-loop`
**Your job:** mechanism → reproduction → fix → regression test → postmortem. Don't open `_answers/incident-004.md` early.

## What on-call saw (Mon 07:30)
Postgres disk alert: `RunEvent` grew from 41 M to 44.1 M rows overnight. Top offenders:
```
SELECT run_id, count(*) FROM "RunEvent" WHERE at > now() - interval '12 hours' GROUP BY 1 ORDER BY 2 DESC LIMIT 4;
 cmufts7f9…  21,604
 cmuftx01a…  21,597
 cmufty9kk…  21,590
 cmufsz3qq…      11
```
Those three runs flap between `running` and `retrying`. Status was never `failed`. Engine log, every ~2 s since Sunday 19:00:
```
engine: run cmufts7f9… attempt 1 failed, retrying: [ { "validation": "email", "code": "invalid_string", "message": "Invalid email", "path": ["to"] } ]
engine: run cmufts7f9… executed
engine: run cmufts7f9… attempt 1 failed, retrying: [ { "validation": "email", … } ]
engine: run cmufts7f9… executed
```
Redis `INCR`-style job ids went from 1.2 M to 1.64 M overnight. Trigger payload of the first run: `{"email":"ana.at.example.com","name":"Ana"}`.
Other orgs' runs are still succeeding, and the p95 queue wait went from 40 ms to 1.9 s.

## Deploys in the window
- Sun 18:30: **PR #95** "feat(engine): retriable-failed runs with backoff (ADR-0016)" (`git show training/incidents/004-retriable-failed-loop`).
  The PR description says "capped at 5 attempts".

## Questions
1. The PR caps attempts at 5. Show exactly why the cap never triggers.
2. Is an invalid email a retriable failure? Classify every error a run can throw (look at `connector-sdk/src/errors.ts`, zod, `ExprRenderError`,
   "no healthy connection for…", Prisma errors) into *retry the step / retry the run / fail and park for a human*.
3. Where must the retry budget live so that it survives re-enqueueing, crashes and replay?
4. How do you stop the three runs *now* without deploying? (There's no admin API. Look at the tables and the queue.)

## Reproduce
`lab.ps1 farm` → worker from the worktree →
`seed.mts --reset --runs 1 --root <wt> --trigger "{\"email\":\"ana.at.example.com\",\"name\":\"Ana\"}"` → `seed.mts --runs 3 --root <wt>` → wait 40 s →
count `attempt 1 failed` in `training/lab/worker.log.err` and events for the run with `inspect.mts <runId>`.
