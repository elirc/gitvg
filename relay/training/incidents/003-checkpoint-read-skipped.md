# Incident 003: "Duplicate #signups messages after the node rotation. Emails are fine"

**Branch:** `training/incidents/003-checkpoint-read-skipped`
**Your job:** mechanism → reproduction → fix → regression test → postmortem. Commit to a cause before opening `_answers/incident-003.md`.

## What on-call saw (Sat 03:25)
Customer Slack screenshot (ChatBox #signups):
```
03:10:41  New signup: user7986_0@example.com (mail em_1)
03:11:52  New signup: user7986_0@example.com (mail em_1)
```
The same pattern appears for 57 signups, all triggered between 03:08 and 03:11. At 03:10:45 the platform team rotated the engine node pool
(pods **SIGKILLed** after a 0 s grace period by a misconfigured PDB, which is a separate ticket).

For those 57 runs:
| Vendor | Side effects per run | Expected |
|---|---|---|
| MailPost (welcome email) | 1 | 1 |
| ChatBox (#signups post) | **2** | 1 |
| CalendarLite (onboarding call) | 1 | 1 |

Every run ended `succeeded`. Run events for one of them:
```
#0 03:10:40 run.started · #1 step.started s0 · #2 step.succeeded s0 · #3 step.started s1 · #4 step.succeeded s1 · #5 step.started s2
#6 03:11:51 run.started · #7 step.started s0 · #8 step.succeeded s0 · #9 step.started s1 · #10 step.succeeded s1 · …
```
StepRun rows were written at 03:10:41 (`s0`, `s1`) and updated again at 03:11:52 with the **same** idempotency keys.

Last month's rotation (same kill -9 behaviour, same relay) produced zero duplicates.

## Deploys in the window
- Wed: **PR #93** "perf(engine): skip checkpoint lookup on first delivery" (`git show training/incidents/003-checkpoint-read-skipped`), CI green.
- Thu: ChatBox connector docs only.

## Questions
1. Why did the email *not* duplicate while the chat message did? Name the component that saved you.
2. The run was redelivered about 70 s after the kill. Which BullMQ settings produce that number, and what does BullMQ record on the job when it happens?
3. Why did this pass code review and every test? What test would have failed?
4. The third step (calendar) was mid-call when the pod died. Did the event get created? How would you know from Relay's data alone?

## Reproduce
`lab.ps1 farm -Chaos '{"calendarlite":{"latencyMs":8000}}'` → worker from the worktree → `seed.mts --reset --runs 1 --root <wt>` → about 4 s later
`lab.ps1 kill-worker` → start the worker again → wait about 75 s → `inspect.mts --verbose`. Then repeat on `training/base/engine-boots` and compare.
