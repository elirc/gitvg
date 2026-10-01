# Incident 001: sealed answer (resume on the latest version)

## Root cause
PR #88 makes a run that has `startedAt` set (a resume or retry) execute `run.relay.versions[0]`, the **latest published** version, instead of the pinned
`run.version` (`apps/engine/src/worker.ts`, `execute`). Resume is keyed by **step id** (`doneIds.has(s.id)`), and step ids are **positional**
(`s${n}` from `apps/web/src/app/builder/page.tsx:79`). v2 inserted a step at the front, so every id shifted and "s1" now names a different activity:

| v1 checkpoint (history) | v2 step with that id | what resume did |
|---|---|---|
| `s0` = welcome email (done, `em_1`) | `s0` = email **sales** | skipped as "done"; rehydrated the *welcome* email output as the sales step's output. **Sales never emailed.** |
| `s1` = #signups post (in flight at the kill) | `s1` = **welcome email** | not done → executed with key `run:s1` → a key MailPost has never seen → **second welcome email** (`em_3`). |
| none | `s2` = #signups post | executed. v1's in-flight post *also* landed (the farm finished the request after the worker died), so there were 2 chats in the lab. |
| none | `s3` = book call | executed |

The idempotency key did its job perfectly. It was derived from `(runId, stepId)`, and the *meaning* of `stepId` changed under it. This is the Relay
version of the classic durable-execution rule: **replaying recorded history against different workflow code is non-deterministic.** Temporal
fails such a replay with a non-determinism error. Relay silently runs it.

The second customer: their job was still waiting when the fleet died, so its run had `startedAt = null`. That's a *fresh* run → pinned v1 → one welcome
email, and no sales email because v1 has none. Correct per v1, but the customer expected v2 behaviour for triggers after 14:02, which is a product question (M3).

Lab (2026-09-24): two runs, a kill during v1 `s1` (ChatBox latency 8 s), v2 published, restart → the resumed run showed `emails=2` for the same user,
0 sales emails, and StepRun rows `s0..s3` under a Run whose header says `v1`.

## Diagnostic path a senior takes
1. The run header says v1 but there's a `s3` StepRun, and v1 has no `s3`. **The data contradicts its own version pin.** That's the smoking gun: grep who chooses the definition.
2. The events show two `run.started` 90 s apart → a redelivery (stalled job after the kill: `lockDuration` 30 s + `stalledInterval` 30 s + a worker restart).
3. Diff v1 and v2 by *id → activity* rather than by position. Every shifted id is a candidate for a skip (lost effect) or a re-run (duplicate effect).
4. Scope query: runs with `startedAt < publish time < finishedAt` whose StepRun ids don't match their pinned version:
   `SELECT r.id FROM "Run" r JOIN "StepRun" s ON s."runId"=r.id JOIN "RelayVersion" v ON v.id=r."versionId" WHERE r."relayId"=$1 AND r."startedAt" < $publishedAt AND NOT (v.definition->'steps') @> jsonb_build_array(jsonb_build_object('id', s."stepId")) GROUP BY r.id;`

## Fix
1. Revert #88. **A run executes the version it was pinned to, always** (resume, retry and redelivery included). The version is part of the run's identity.
2. Make step identity stable across edits (ladder M1): the builder generates a UUID/slug once per step and never renumbers it. The API rejects duplicate ids (`relays.ts` draft validation).
3. Defence in depth: at resume, assert every checkpointed `stepId` exists in the pinned definition with the same `connector.action`. If not, **fail loudly** (`run.failed` with `NON_DETERMINISTIC_RESUME`) rather than guessing.
4. Support #412 ("retry my failed runs with the fix") is a **replay onto a chosen version**, which exists: `POST /api/runs/:id/replay {versionId}`. It creates a new run whose
   history starts empty. Make that an explicit bulk action, with a dry-run plan and a clear warning about which steps will re-fire (and see review #5 on keys).

## Regression test (engine, no infra)
In `executor.test.ts`/a new `resume-determinism.test.ts`: checkpoints `{s0: welcome}` from v1, then call the resume path with the run pinned to v1 while v2 is "latest".
Assert the executed steps equal v1's remaining steps and that no step id outside v1 is executed. Add a unit test that the resume guard throws when a checkpoint id's
`connector.action` differs from the definition's.

## Postmortem (model)
- **Impact:** 57 customers got a duplicate welcome email, 57 + N leads never reached sales, and history is internally inconsistent (v1 header, v2 steps).
- **Trigger:** v2 publish at 14:02 coincided with a hard kill of the fleet. PR #88 had shipped at 13:40.
- **Root cause:** executing recorded history against a different definition, with positional identity.
- **Why not caught:** no test exercises resume across a publish, the review focused on the support ticket's intent, and positional ids looked harmless.
- **Actions:** revert (done) · stable step ids + duplicate-id validation · a resume determinism guard · bulk "replay on version X" with dry-run · an alert on `run.version` ≠ executed shape.
