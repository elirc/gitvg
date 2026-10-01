# Incident 001: "Customers got the welcome email twice, and sales never heard about them"

**Branch:** `training/incidents/001-resume-on-latest-version` (base `training/base/engine-boots` + one suspect commit)
**Your job:** find the mechanism, reproduce it in the lab, propose the fix and the regression test, and write the postmortem. Commit to a root cause
in writing before you open `_answers/incident-001.md`.

## What on-call saw (Tue 14:20)
Support ticket from Acme (org `acme`): *"Some new signups got our welcome email twice. And the sales alert we added at 14:02 never fired for
them."* Acme's relay "Signup welcome" was edited and **v2 was published at 14:02:31**. The engine fleet was also restarted by the 14:02
node-pool rotation (workers were killed, not drained).

Run page for one affected run (the header says **v1**):
```
run cmufthtv2… status=succeeded version=v1 started=14:02:13 finished=14:03:46
 stepId  status     idempotencyKey     committedAt  output
 s0      succeeded  cmufthtv2…:s0      14:02:14                    {"id":"em_1","status":"queued"}
 s1      succeeded  cmufthtv2…:s1      14:03:37                    {"id":"em_3","status":"queued"}
 s2      succeeded  cmufthtv2…:s2      14:03:45                    {"ts":"1700000002","channel":"#signups"}
 s3      succeeded  cmufthtv2…:s3      14:03:46                    {"id":"evt_2"}
events: #0 run.started · #1 step.started s0 · #2 step.succeeded s0 · #3 step.started s1 · #4 run.started · #5 step.started s1 · …
```
MailPost's own log for that customer: `em_1 → user13548_0@…  "Welcome to Acme"` and `em_3 → user13548_0@…  "Welcome to Acme"`.
No email to `sales@acme.test` for this run. Another signup, triggered at the same minute, got exactly one welcome email and **no** sales email either.
Signups after 14:04 look perfect.

Relay v1: `s0` welcome email → `s1` post to #signups → `s2` book onboarding call.
Relay v2: `s0` **email sales** → `s1` welcome email → `s2` post to #signups → `s3` book onboarding call.

## Deploys in the window
- 13:40 **PR #88** "fix(engine): resumed runs pick up the relay's latest published fix (#412)". Diff: `git show training/incidents/001-resume-on-latest-version`.
  Reviewed and approved. CI green (52 engine tests).
- 13:55 web: builder copy changes only.

## Questions to answer in your write-up
1. Explain *each* row of the StepRun table above: which version's step does it belong to, and why did it execute (or not)?
2. Why did the second customer get one email and no sales alert?
3. Which rows of the Run, StepRun and vendor data would you check to find *every* affected run? Write the query.
4. What should support #412 have been solved with instead?

## Reproduce (lab, about 5 min; see `training/lab/README.md`)
`lab.ps1 farm -Chaos '{"chatbox":{"latencyMs":8000}}'` → `lab.ps1 worker -Root <inc-001 worktree>` → `seed.mts --reset --runs 2 --root <wt>` →
about 4 s later `lab.ps1 kill-worker` → `seed.mts --publish welcome-v2 --root <wt>` → start the worker again → wait about 90 s (why that long?) → `inspect.mts <runId>`.
