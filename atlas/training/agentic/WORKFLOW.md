# Agentic exercise: ship M2 (prepare at scale) with an agent and prove it didn't lie

Ticket: `training/ladder/M2-prepare-run-at-scale.md`. Budget: ~3 h. You write the words, agents write most
of the code, and **you** own the result. Concept page: `apprenticeship/curriculum/05-verify-before-trust.md`.

## Step 0 — worktree (2 min)
```
git -C C:\Users\Owner\Desktop\gitvg\atlas worktree add ..\atlas-m2 -b training/ladder/m2-prepare-at-scale main
```
Never let an agent work in the main tree. It has uncommitted changes that aren't yours to touch.

## Step 1 — YOUR spec and design note (45 min, no agent)
Write `SPEC.md` in the worktree (don't commit it to main):
- Problem, in numbers (round-trips for N, 1.2 ms latency, 60 s gateway).
- The **invariants the agent must not break**: payslip numbers are identical (name the golden tests), there's
  still one transaction, Application doesn't reference EF (`DependencyRuleTests`), the natural-key idempotency
  holds, and no public contract changes.
- The design: the new port signatures (write them out), the query shapes, and how the unique-index race becomes
  a 200.
- Acceptance tests *by name*, including the constant-query-count test for 3 vs 300 workers.
- The non-goals: no LedgerPay batching, no background job (S2), no `COPY`.

## Step 2 — implementer agent (30–45 min)
Prompt skeleton (fill it in, don't paste it as-is):
```
You are implementing SPEC.md in this repo (C#/.NET 10, hexagonal, see README). Work only in this worktree.
Constraints: <paste the invariants>. Do not modify existing golden or use-case tests except the in-memory fakes in
tests/Atlas.Application.Tests/Fakes. Add the tests named in the spec first and show them failing, then
implement. Run: dotnet build -warnaserror && dotnet test. Report: files changed, test counts before/after,
and anything you could not do. Do not claim a number you did not measure.
```

## Step 3 — adversarial reviewer (a different model if you can, 20 min)
Give it the diff (`git diff main...HEAD`) + SPEC.md + this instruction:
```
Review ONLY for: correctness (numbers, ordering, edge cases like a worker with no terms),
architecture (layer rule, ports), security/tenancy (every new query org-scoped?), performance
(is the query count really O(1)? parameter limits? change tracker?), tests (do they assert the
claim or just run the code?), failure handling (the unique-index race, cancellation).
No style comments. For each finding: file:line, why it's wrong, a failing test that would prove it.
```

## Step 4 — revision (agent) + verification (YOU, 30 min)
Run `training/agentic/VERIFY_AI_OUTPUT.md` line by line. Anything you can't tick goes back to the agent with
the failing evidence.

## Step 5 — your explanation (15 min, no agent)
Write ≤ 300 words: what changed, why the query count is constant now, what still grows with N, what happens on
the double-click, and what you'd do next (S2). Give it to the reviewer model with: *"Grade this explanation
against the diff. Flag any claim the diff does not support. Score 0–10 and list the gaps."*
Keep the grade. It goes into `interview/PROJECT_STORIES.md` story 5.

Rubric: `training/_answers/agentic.md`
