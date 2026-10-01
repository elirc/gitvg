# 20 technical questions about Relay (answers: `../_answers/interview-technical.md`)

**API design**
1. `POST /hooks/t/:bindingId` creates a Run and then enqueues. If the enqueue throws, the vendor gets a 500 and retries the webhook. What happens, and how would you make the hook idempotent?
2. Replay has one "LIVE" button. Design the API so "retry this failed run" and "run this again" are different, and say what each does to idempotency keys.
3. `GET /api/runs/:id` returns every event. Design the paginated contract, and say what the run page loads first.

**Database**
4. `RunEvent.seq` is assigned with `count(*)` and fire-and-forget inserts. Show an interleaving that loses an event, and give two correct ways to assign `seq`.
5. Write the conditional UPDATE that claims a run for one worker, and explain why `SELECT … then UPDATE` is wrong.
6. `StepRun` has `@@unique([runId, stepId])`. What does the builder's `s${steps.length}` do to that constraint's meaning?
7. RunEvent is 300 GB. Give the partitioning, retention and purge plan, and explain why `DELETE … WHERE type='step.heartbeat'` in one statement is a bad idea.

**Durable execution**
8. Why can't "resume from our last checkpoint" alone prevent duplicate emails? What closes the gap?
9. MailPost uses `vendorKey`, SheetLite `naturalKey`, ChatBox `dedupeWindow`. For each: who enforces it, over what scope, and what goes wrong at the edges?
10. A worker is SIGKILLed mid-step. Walk through exactly what BullMQ does and when the run resumes. What does `job.attemptsMade` say?
11. What makes a resumed Relay run non-deterministic? Give three concrete sources in this codebase.
12. You need "wait 2 days". Why is `setTimeout` wrong, and why is "a delayed BullMQ job" not enough by itself?
13. Where must a retry budget live so that it survives re-enqueueing? What went wrong in incident 004?

**Testing**
14. Why did 151 tests miss the fact that the engine couldn't start? Design the smallest test that would have caught it, and the one integration test you'd add next.
15. How would you test "a crash between the vendor call and the checkpoint doesn't duplicate" against the *real* worker, not a fake executor?

**React / web**
16. The run page for a 10-hour run: what should it poll, how often, and how do you avoid re-rendering 10k events every poll?
17. The builder generates step ids on the client. Where should identity be generated, and why does it matter for resume?

**Security / ops**
18. `RELAY_MASTER_KEK` has a hardcoded default. What happens in prod if the env var is missing, and how should boot behave?
19. The postmortem says the breaker tripped, but the breaker has no caller. How do you handle docs that lie during an incident? What do you change in the process?
20. Name three alerts you would add to Relay tomorrow, with the query or metric behind each, and which incident each would have caught.
