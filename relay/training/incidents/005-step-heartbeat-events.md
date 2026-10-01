# Incident 005: "The run page times out for our big export relays"

**Branch:** `training/incidents/005-step-heartbeat-events`
**Your job:** find the mechanism, measure it, propose the fix and the data clean-up, write the postmortem. Don't open `_answers/incident-005.md` early.

## What on-call saw (two weeks after a deploy)
Customer: *"Opening a run of our nightly 'Export CRM → SheetLite' relay spins for 4 to 6 seconds, and sometimes the browser tab dies. Small relays are fine."*

API latency, `GET /api/runs/:id`:
```
                    p50      p95      p99      response size p95
two weeks ago       14 ms    38 ms    90 ms       9 KiB
this week           22 ms   3.9 s    11.8 s      11 MiB
```
Postgres:
```
relation "RunEvent": 41 GB (+28 GB in 14 days)          rows/day: 3.1 M → 74 M
top event types, last 24 h:  step.heartbeat 71.9 M · step.started 0.9 M · step.succeeded 0.9 M · run.started 0.4 M
insert rate into RunEvent: 850/s steady (was 35/s)       checkpoint write p95 (StepRun upsert): 6 ms → 41 ms
```
The export relay has one step that calls a slow vendor endpoint, and it typically runs 10 to 14 hours. No errors, no failed runs.

Lab reference (this laptop, lab Postgres): the exact `GET /api/runs/:id` Prisma query for a single run takes 17 ms with 10 events,
604 ms with 10k events and 3.4 s with 50k events (10 MB of JSON).

## Deploys in the window
- **PR #97** "feat(engine): step heartbeats for stuck-run detection (ADR-0016)" (`git show training/incidents/005-step-heartbeat-events`).
- PR #96 web: run page shows a spinner while loading.

## Questions
1. Estimate the heartbeat rows produced by *one* 12 h export run and by the whole fleet (assume 850 in-flight steps on average). Does it match the dashboard?
2. Why did `StepRun` checkpoint writes get slower when only `RunEvent` grew? (Look at *how* `emit` writes, and at the Prisma pool.)
3. The PR's goal, telling slow from dead, is legitimate. What is the right *data shape* for liveness, and where should it live?
4. What do you do with the 70 M heartbeat rows already written, on a table that's being written to at 850/s?

## Reproduce
`lab.ps1 farm -Chaos '{"mailpost":{"latencyMs":6000},"calendarlite":{"latencyMs":6000}}'` → worker from the worktree →
`seed.mts --reset --runs 3 --root <wt>` → `inspect.mts <runId>` (count the events against a run on the base branch).
