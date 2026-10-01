# Folio training lab (B05, LAB tier): CRDT and offline sync

Folio is the portfolio's **local-first lab**: a Yjs CRDT behind a hand-built sync provider, IndexedDB offline persistence, a toy
RGA (`packages/crdt-101`), version history and a ProseMirror schema that every browser carries. Most material here came from **running
code**. All five incidents were reproduced, and the main-branch bugs were proven with tests on 2026-09-24. Numbers come from vitest probes
on this laptop (slower than typical CI; compare ratios, not absolutes).

> The incident briefs show alerts and dashboards "as on-call would see them". Folio has no metrics stack yet (review R16), so treat those as the
> numbers you *would* see. The underlying ratios were measured.

## Contents
| Folder | What | Sealed answers |
|---|---|---|
| `ladder/` | J1–J2 junior, M1–M4 mid, S1–S3 senior | `_answers/ladder-*.md` |
| `review/` | 60-min blind review of the sync layer + `COMPARE.md` | `_answers/review.md` (23 findings) |
| `incidents/` | 5 incident briefs, each with a bug on `training/incidents/NNN-*` | `_answers/incident-NNN.md` |
| `navigation/` | architecture with evidence, first-change guide, 4 "Why?" drills, change request CR-31 | `_answers/navigation-change-request.md` |
| `agentic/` | M1 run as spec → implementer → adversarial reviewer → your graded explanation | graded against `_answers/ladder-M1.md` |
| `interview/` | 5 STAR stories, 20 questions, system design, mock defense script, 24 flashcards | `_answers/interview-technical.md` |

## Setup
```
pnpm install --frozen-lockfile
pnpm --filter @folio/db generate      # otherwise 2 api suites fail to import (@prisma/client not initialized)
pnpm turbo run test                   # baseline: 195 tests green (crdt-101 10, collab 56, editor 74, shared 41, storage 6, api 8)
```
Incidents: with a clean working tree, `git switch training/incidents/001-lab-panes-diverge` (the node_modules are shared, so no reinstall),
work there, then `git switch main`. None of the incidents needs Postgres. They reproduce in vitest with in-memory sockets.

## Suggested order (~50–60 h)
1. `navigation/FIRST_CHANGE.md` + `ARCHITECTURE.md` (2 h). Run the tests. Open two browser profiles on one doc and try going offline.
2. `review/EXERCISE.md` (1.5 h incl. COMPARE). Do it **before** the ladder: several real bugs below are review findings.
3. Junior: **J2 first** (you learn what merges actually do), then J1 (6 h).
4. **M1** via `agentic/WORKFLOW.md` (2 days). It's the core bug and it unlocks S1/S3 reasoning.
5. Incidents 001 → 005 (2–3 h each). Do 004 **after** M1 (its suspect PR is a naive fix of M1's bug).
6. M2, M3, M4 (5 days).
7. `navigation/TRADEOFFS.md` + `CHANGE_REQUEST.md` (3 h).
8. Senior design docs S1, S2, S3 (5–6 days).
9. `interview/` last (it contains spoilers). Mock defense at the very end.

## Real bugs on `main` (not seeded; treat them as tickets and don't fix them on main)
- Offline edits and edits typed during the handshake never reach the server (ladder M1; property test fails on its first case).
- The first `sync1` is dropped if it arrives before `rooms.join` resolves, and two concurrent cold joins split the room (review R2, R3).
- Version restore is a 2-byte no-op, and its test doesn't check content (ladder M2).
- The server re-encodes the whole document on every keystroke: ~1 s per update on a heavily edited doc (review R10).
- `verifyUpdateAuthorship` rejects every pure deletion. Many S13–S15 "hardening" modules are exported but never called (review R9, R16).

## Central concept pages used here (not re-explained)
`C:\Users\Owner\Desktop\opusorganize\apprenticeship\curriculum\`: **08** realtime fan-out (reconnect/catch-up, S1), **11** accessibility
(J1, M4), **12** frontend performance (J1 render cost, M2 budgets), **07** zero-downtime migrations (M3, S3, incident 005: expand/contract
applied to client bundles), **14** load/back-pressure (incident 004), **05** verify-before-trust (agentic). There's no central page for CRDT/offline
sync yet, so this lab is its first home (see the batch report's curriculum candidate).

## Existing learning material in this repo
`docs/curriculum/` (15 sprint lessons), `docs/adr/` (17 ADRs), `docs/sprints/` (PR write-ups + **flaw ledger: a spoiler, and none of its 5 flaws are
reused here**), `LEARNER-GUIDE.md`, `COURSE-RETROSPECTIVE.md`. Read the ADRs alongside `navigation/TRADEOFFS.md`. Be skeptical of
`docs/runbooks/sync-operations.md` and `docs/postmortems/split-brain-drill.md`: they describe wiring that doesn't exist (review R16, R18).
