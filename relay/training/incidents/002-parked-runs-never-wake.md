# Incident 002: "Runs stuck in 'Waiting for vendor' since yesterday's MailPost rate-limit episode"

**Branch:** `training/incidents/002-parked-runs-never-wake`
**Your job:** find the mechanism, reproduce it, fix it, write the regression test and the postmortem. Don't open `_answers/incident-002.md` until you've committed to a cause.

## What on-call saw (Thu 09:10)
Dashboard tile "runs by status" for the last 24 h:
```
succeeded 18,204   failed 31   running 2   waiting 412   (waiting yesterday 08:00: 0)
oldest waiting run: 22 h 41 m          engine queue: wait=0 delayed=0 active=0
```
MailPost had an incident yesterday from 10:05 to 10:50: every call answered `429` with `Retry-After: 8`. It has been healthy since 10:50.
Nothing failed. There are no errors in the engine logs. Workers are idle.

Engine log for one stuck run (all lines for that id):
```
10:12:03 engine: run cmuftpr1e… parked for 8000ms (step s0)
10:12:03 engine: run cmuftpr1e… executed
10:12:11 engine: run cmuftpr1e… parked for 8000ms (step s0)
10:12:11 engine: run cmuftpr1e… executed
```
Redis:
```
> ZCARD bull:relay-runs:delayed          (integer) 0
> HGET bull:relay-runs:cmuftpr1e… finishedOn    "1790271992219"
```
Postgres: `SELECT status, started_at, finished_at FROM "Run" WHERE id='cmuftpr1e…'` → `waiting | 10:12:03 | NULL`.
StepRun has no rows for the run. RunEvent: `run.started`, `step.started s0`. Nothing after that.

A handful of runs that hit a single 429 yesterday recovered fine.

## Deploys in the window
- Mon: **PR #91** "perf(engine): park rate-limited runs instead of sleeping in the worker" (`git show training/incidents/002-parked-runs-never-wake`).
  It adds a unit test ("parks instead of sleeping"), and CI is green (53 engine tests).

## Questions
1. Why do *some* parked runs wake and others don't? Be exact about which BullMQ call decides it.
2. The vendor recovered 22 h ago. Why didn't anything notice these runs? What *should* have noticed?
3. Write the one-off recovery for the 412 runs. Is it safe to re-enqueue them? Why? (Name the mechanism, not "idempotency".)
4. Where should a timer that must survive Redis loss actually live?

## Reproduce
`lab.ps1 farm -Chaos '{"mailpost":{"rate429":1,"retryAfterSec":8}}'` → worker from the worktree → `seed.mts --reset --runs 1 --root <wt>` →
wait 30 s → `docker exec relay-training-redis-1 redis-cli ZCARD bull:relay-runs:delayed` → restart the farm **without** chaos and watch the run for a minute.
