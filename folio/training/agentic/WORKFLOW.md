# Agentic workflow: run ladder M1 through an implementer and an adversarial reviewer

M1 (offline edits never reach the server) is ideal for this exercise: an agent will happily "fix" it in a way that passes a
test and ships incident 004. Your job is to direct, verify and explain. Reference: curriculum `05-verify-before-trust.md`.

## 0 · You, before any agent (45 min)
Write `training/agentic/M1-spec.md` (≤ 1 page):
- **Problem statement** in your own words, with the two loss windows (offline; between `sync1` and `sync2`) and the early-message race in `ws.ts`.
- **Design note:** the message sequence after the fix, which side ships first and why, and what's O(delta) about it.
- **Acceptance tests** as names only: the red test on main, the property test through `Provider`+`YRooms`, recovery of already-stranded IDB edits.
- **Out of scope:** backoff policy, versioning (M3), auth.
- **Non-negotiables:** no full-state send, no weakening of existing assertions, docs updated.

## 1 · Implementer agent
Prompt skeleton (paste your spec below it):
```
You are implementing FOL-230 in the Folio monorepo (pnpm, TypeScript, vitest, Yjs 13.6).
Read: packages/collab/src/{provider,protocol,offline}.ts, apps/api/src/{yroom,ws}.ts, docs/sync-protocol.md.
Follow the attached spec exactly. First write the failing test and show its failing output. Then implement.
Do not modify existing test assertions. Do not send encodeStateAsUpdate(doc) without a state vector.
Report: files changed, test output before/after, and anything in the spec you disagreed with.
```
Save its diff and report as `M1-implementer.md`.

## 2 · Adversarial reviewer (a different model if available; otherwise a fresh session with no memory of step 1)
```
You are reviewing a PR to a collaborative editor's sync protocol. Review ONLY: correctness, protocol compatibility with
clients that don't have this change, failure handling (messages before join, disconnect mid-handshake, duplicate delivery),
performance (bytes per reconnect, server CPU per message), and whether the tests would fail if the fix were reverted.
No style comments. For each finding: severity, file:line, a concrete failing scenario (message sequence), and a suggested test.
Also answer: does any code path send O(document) bytes? Does the property test go through the real Provider and YRooms?
```
Give it the diff + the spec. Save as `M1-review.md`.

## 3 · Revision
Feed the review back to the implementer, **or** make the changes yourself. Every accepted finding gets a test. Rejected findings get one line explaining why.

## 4 · Verification (you, not an agent). Tick each box with evidence
- [ ] `git stash` the fix → the new tests **fail** on main (paste the output). Unstash → they pass.
- [ ] The property test instantiates `Provider` and `YRooms` (grep the test file). It isn't just `Y.Doc`s.
- [ ] Bytes per reconnect measured: the offline-delta case vs a no-change reconnect (the latter should be ~tens of bytes).
- [ ] An old-client simulation: the unchanged `Provider` from `main` against the new server still converges.
- [ ] `docs/sync-protocol.md` matches the code (the server sends `sync1`).
- [ ] No placeholder behaviour: search the diff for `TODO`, `catch {}`, `as any`, commented-out asserts, `numRuns` lowered.
- [ ] Every claim in the implementer's report checks out against the code (list any that don't).
- [ ] `pnpm turbo run typecheck test` green. Run the property test 3× with different seeds.

## 5 · Your explanation (graded)
Write ≤ 300 words: what was broken, the mechanism of each loss window, why your fix is O(delta), why the rollout order is safe for old
clients, and what the property test would catch that the old tests couldn't. The reviewer model grades it against
`training/_answers/ladder-M1.md` with this rubric: mechanism correct (3), compatibility reasoning (2), test adequacy (2), cost reasoning (2),
honesty about what's still not covered (1). Keep the grade and the feedback in `M1-grade.md`.

**Tell-tales that the agent went wrong** (from incident 004 and review R17): it sends the full state "because merges are idempotent", tests with
bare `Y.Doc`s, lowers `numRuns` to make CI faster, or "fixes" the early-message race with a `setTimeout`.
