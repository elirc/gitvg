# Agentic exercise: ladder M2 (run lease + fencing) with an implementer and an adversarial reviewer

Why M2: the bug class (two executors of one run, zombie writes) is one an agent will "fix" plausibly and wrongly (a Redis lock, a status check without a conditional UPDATE, or a
heartbeat written as events). You're training yourself to catch that.

## 0. Your spec (you write it, ≤ 1 page, no agent yet)
Answer M2's "Explain before touching" in writing. Then write: the schema change, the claim SQL, the fence check on every StepRun/Run write, the heartbeat interval, the sweeper, the
acceptance tests, and **what's out of scope** (breaker, dedupeWindow: separate PRs).

## 1. Design note (you, 10 lines)
The failure-window table for `execute`: die after claim, after vendor call, after checkpoint, after `run.succeeded`, and during a stall of 45 s.

## 2. Implementer agent
Prompt: *"Implement exactly this spec in `apps/engine/src/worker.ts` and `packages/db/prisma/schema.prisma` of the Relay repo on a branch `training/m2-lease`. Do not change connectors,
executors' retry logic or the API. Every Postgres write in `executeVersioned`/`executeDagVersioned` must be fenced. Add the tests from the spec. Run `pnpm --filter @relay/engine test`
and `tsc --noEmit` and paste the output. List every place you were unsure."* Work in a worktree (see `training/lab/README.md`).

## 3. Adversarial reviewer (a different model if available; otherwise a fresh session with no implementer context)
Prompt: *"You are reviewing a lease/fencing change to a durable workflow engine. Only report issues in: correctness under concurrency, crash windows, idempotency of side effects,
security, performance (DB write amplification), tests that don't test the claim. No style. For each finding: file:line, the interleaving or crash point that breaks it, and a test that
would fail. Specifically check: is the claim a single conditional UPDATE? Is the fence checked by the database or only by the worker? Can a checkpoint be written after the lease was
lost? Does the heartbeat scale with time or with work? Is BullMQ's job lock being confused with the run lease?"*

## 4. Revision
Feed the reviewer's findings back to the implementer. You decide which are valid. Write one line per finding: accept / reject + why.

## 5. Verification (you, not an agent)
Checklist for AI output:
- [ ] Run the tests yourself. Read the test bodies: does any test actually run two claimers concurrently against Postgres, or is it a mock that always returns 1 row?
- [ ] Read the whole diff. Find every `prisma.*.update/upsert/create` in the worker and confirm the fence is in the `WHERE`/transaction.
- [ ] Check the claims against the code: "heartbeat renews the lease" → find the interval, the UPDATE, and what happens when it returns 0 rows.
- [ ] Look for fake or placeholder behaviour (`// TODO`, `catch {}`, a sweeper that's defined but never started, a new status that's missing from `RunStatus`).
- [ ] The migration is expand-only and reversible (new nullable columns/defaults, no rename).
- [ ] The lab: `incidents/003` scenario on your branch → one chat message. Also: start **two** workers (`lab.ps1 worker` twice with different log names, or run one manually) and a stall (pause one with a debugger for 45 s) → one execution per step.

## 6. Your explanation (graded by the reviewer)
Write ≤ 300 words: what the lease guarantees, what it doesn't (the vendor call of a zombie can still happen, so why is that OK?), and the numbers you chose. Ask the reviewer to grade it
against `../_answers/ladder-M2.md` using: mechanism correctness (0 to 4), honesty about limits (0 to 3), and numbers justified (0 to 3).
