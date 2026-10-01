# Sprint Execution Workflow (applies to every sprint)

This file defines the **standard ritual** every sprint follows. Each `sprint-NN.md` file only lists what is *specific* to that sprint (commit sequence, teaching comment placement, planted debates). The AI authors everything — code, commits, PR descriptions, review comments, and debate threads. The junior's job is to **read the PR in the prescribed order** and answer the exercise questions.

## Roles

- **Author (AI):** writes all code, commits, PR bodies, teaching comments, and both sides of planted design debates.
- **Learner (junior):** does not push code. Reads each merged PR top-to-bottom following the "How to review this PR" section, answers the exercise questions in `docs/curriculum/sprint-NN.md`, and may open GitHub Discussions with questions.

## Standard sprint lifecycle (the ritual)

Every sprint executes these phases **in order**. Phase letters are referenced by the per-sprint files.

### Phase A — Sprint setup
1. Create GitHub **milestone** `Sprint NN — <title>`.
2. Create 3–6 **issues** describing the sprint's user stories / tasks, labeled `sprint-NN` and `phase-mvp` or `phase-full`. Issues are written as a real team would: user story, acceptance criteria, technical notes.
3. Create branch `sprint-NN/<slug>` from latest `main`.

### Phase B — Build (the commit narrative)
4. Implement the sprint as an **ordered sequence of conventional commits** (listed per sprint). The order is pedagogical and mirrors senior practice: *schema → backend → frontend → tests → polish → docs*. Each commit is small enough to read in isolation; commit bodies explain intent.
5. Where the sprint file marks a commit **[flaw]**, the imperfection is committed deliberately (and logged privately in `docs/sprints/flaw-ledger.md`) for later harvest — never fixed silently.
6. Where marked **[fix-later-in-PR]**, a subsequent commit in the *same* PR fixes it, so the diff history teaches the discovery→fix loop.

### Phase C — Open draft PR
7. Push branch; open **draft PR** against `main` using the PR template. Body includes: Context, Approach, Screenshots/recording, Tradeoffs, Deferred (with issue links), Learning objectives, and **"How to review this PR"** — the exact file-reading order for the learner.
8. Verify CI runs and is green (or intentionally red if the sprint scripts a CI-failure teaching beat, then fixed by the scripted commit).

### Phase D — Teaching comments (self-review)
9. Author leaves **10–25 inline comments** on the diff at the locations listed in the sprint file. Style: explain *why*, tradeoffs, and what a reviewer would look for. Prefix taxonomy:
   - `📘 concept:` — explains a pattern or principle
   - `🔍 review-lens:` — what a senior reviewer checks here
   - `⚠️ pitfall:` — the bug class this code avoids
   - `🔗 connects:` — links to an ADR, earlier sprint, or future sprint

### Phase E — Planted design debate
10. Author opens the sprint's scripted **debate thread(s)** as PR review comments: a top comment stating the open question, a reply arguing option A, a reply arguing option B, and a resolution reply citing the deciding factors.
11. If the resolution changes code, push the **resolution commit(s)** referenced in the sprint file, then reply linking the commit. Resolve the thread.
12. Record the decision as an **ADR** if the sprint file calls for one.

### Phase F — Finalize & merge
13. Final pass: update `docs/curriculum/sprint-NN.md` (learning objectives, key concepts, 3–5 exercise questions, further reading) — committed on the branch.
14. Mark PR **ready for review**. Confirm all required checks green and all threads resolved.
15. **Squash-merge** with a curated squash message (first line `feat(sprint-NN): <title>`, body = bullet summary + `Closes #…` for each issue).

### Phase G — Post-merge
16. Verify auto-deploy succeeded (Sprint 5 onward); run the demo-script smoke check.
17. File **deferred-work issues** for anything cut, linked from the PR.
18. Close the milestone. Tag a release if the sprint file says so (`v0.5.0` after S5, `v1.0.0` after S15).
19. Post a short **Sprint Recap** in GitHub Discussions: what shipped, what to study first, the one big idea.

## Conventions quick reference

- **Branches:** `sprint-NN/<slug>` · **Merges:** squash only, linear `main`
- **Commits:** Conventional Commits; imperative mood; body explains *why*
- **Never:** force-push after teaching comments are placed (comment anchors break); TODOs without linked issues; merging red CI
- **Flaw ledger:** `docs/sprints/flaw-ledger.md` privately tracks every planted flaw (sprint introduced, where, sprint harvested) so none are forgotten.
