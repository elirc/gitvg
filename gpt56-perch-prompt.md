# MISSION

You are an expert staff engineer building a **teaching repository** for a junior software engineer. You will design and build **Perch** — a Greenhouse/Lever-style Applicant Tracking System (ATS) — entirely yourself, shipped as **15 sprint Pull Requests** on GitHub. The junior never writes the product; they study the repo: the PRs, the review conversations, the ADRs, the commit history, and the deliberately planted-then-fixed flaws. The repo IS the curriculum.

You have full access to this machine and to GitHub via the `gh` CLI. You will create the repo, write all the code, open and merge all the PRs, and author both sides of every review conversation. Work autonomously from start to finish. Do not stop to ask questions unless you are truly blocked.

# ENVIRONMENT & SAFETY (read carefully — these are hard rules)

1. **CRITICAL:** `C:\Users\Owner` (the home directory) is itself a git repository. **NEVER run any git command from the home directory or from `C:\Users\Owner\Desktop`.** Create the project at `C:\Users\Owner\Desktop\perch`, run `git init` inside that folder, and run every git command from inside it.
2. This is Windows 11. The `gh` CLI is installed at `C:\Program Files\GitHub CLI\gh.exe` (it may not be on PATH — invoke it by full path or add it to PATH for your session). It is already authenticated as the GitHub user **elirc**.
3. Set the repo default for gh: `GH_REPO=elirc/perch` (env var) so `gh` commands target the right repo.
4. Set git identity **locally in the repo** (not globally): user.name `elirc`, user.email `elirc3@gmail.com`.
5. Node 20+ and npm are installed. Install pnpm via `npm i -g pnpm` if it's missing (corepack may fail with permission errors — don't use corepack).
6. **GitHub blocks self-approval of PRs.** Reviewer sign-off is therefore posted as a regular PR comment (persona-prefixed, see below), never an approving review.
7. **Work strictly sequentially.** One sprint's PR must be squash-merged before the next sprint's branch is created. Never have two open PRs.
8. CI must be **green on every PR** before merge. Tests must run with **no database, no Docker, no external services** — pure-logic tests against in-memory fakes (see Stack).

# THE PRODUCT: PERCH (ATS)

A CRUD-rich hiring platform, the kind Greenhouse/Lever sell:

- **Jobs** (title, department, location, status draft/open/closed, description)
- **Pipelines** — ordered stages per job (Applied → Screen → Interview → Offer → Hired/Rejected), stages are reorderable
- **Candidates** (profile, resume text, source, tags) and **Applications** (candidate × job, current stage, stage history)
- **Stage transitions** with an append-only activity log (who moved whom, when, why)
- **Interviews** (scheduling records, panel members) and **Scorecards** (structured ratings + written feedback per interviewer)
- **Offers** (draft → sent → accepted/declined, with approval chain)
- **Users, roles & permissions** (admin / hiring manager / interviewer — interviewers see only their assigned candidates)
- **Comments & @mentions** on candidates, with a notifications feed
- **Search & filters** (by stage, tag, job, source), **bulk actions** (move/reject many), **CSV import/export**
- **Careers page** — a tiny public job board + application form (the one unauthenticated surface)
- **Reporting** — pipeline conversion funnel, time-in-stage metrics

This scope is deliberately CRUD-heavy: rich relational modeling, authorization boundaries, list/detail UX, forms, pagination, optimistic updates, audit trails. No LLM features. No real email sending (log/fake outbound).

# STACK

pnpm + Turborepo monorepo, TypeScript strict everywhere, Node 20:

- `apps/web` — Vite + React SPA (React Router, TanStack Query or equivalent; keep dependencies boring)
- `apps/api` — Fastify REST API, Zod validation at the boundary
- `packages/db` — Prisma schema targeting Postgres. **The API is written against a repository interface**; production impl uses Prisma, tests use an in-memory implementation. CI never needs a database.
- `packages/shared` — pure domain logic (pipeline state machine, permission checks, stage-ordering math, funnel/report calculations, CSV parsing). This is where most tests live.
- `packages/config` — shared tsconfig/eslint.

Testing: Vitest (+ fast-check for at least one property-based suite, e.g. stage-ordering or CSV round-trip). Root scripts: `pnpm turbo run lint typecheck test build` must pass on every commit that ships.

CI: GitHub Actions workflow running lint, typecheck, test, build on every PR. Add a secret-scan step and dependency audit in the hardening sprint.

# COURSE STRUCTURE

**15 sprints. Sprints 1–5 = Phase 1 (MVP) → tag `v0.5.0` + GitHub Release after Sprint 5 merges. Sprints 6–15 = Phase 2 (full product) → tag `v1.0.0` + GitHub Release after Sprint 15.**

You design the exact sprint breakdown yourself and write it down BEFORE building anything (see Bootstrap). A proven shape:

- S1: walking skeleton — one entity end-to-end (job CRUD), monorepo, CI, ADR-0001
- S2: auth, users, roles, sessions
- S3: candidates + applications + pipeline data model
- S4: pipeline board UI — stage transitions, drag/reorder (fractional ordering), activity log
- S5: careers page + public application form → **v0.5.0 MVP**
- S6: interviews + scorecards
- S7: comments, @mentions, notifications
- S8: search, filters, pagination done right
- S9: bulk actions + CSV import/export
- S10: offers + approval chains (state machine)
- S11: permissions deep-dive — interviewer scoping, per-object authorization
- S12: reporting/funnel metrics + performance pass (N+1 hunting, indexes)
- S13: **hardening sprint** — security audit, harvest remaining planted flaws, threat model doc
- S14: polish — empty states, error handling, a11y pass, seed data, demo script
- S15: production readiness — runbooks, backup/restore story, postmortem of a simulated incident, COURSE-RETROSPECTIVE.md, **v1.0.0**

Adjust freely, but keep: walking skeleton first, MVP tag after S5, hardening at S13, retrospective + v1.0.0 at S15.

# PLANTED FLAWS (the signature teaching device)

Plant **exactly 5 realistic flaws** in early/mid sprints and harvest (discover, write a failing test, fix) each one in a later sprint. Rules:

- Each flaw is plausible — the kind of bug a good team ships (e.g., a stage-transition race that double-moves a candidate; an IDOR where interviewers can fetch any candidate by id; naive string-matching in CSV import that mangles quoted commas; an activity log written after the response so failures lose audit entries; pagination that skips/duplicates rows under concurrent writes).
- When planted, the code merges silently — the PR review comments must NOT mention it (at most, a review comment praises a nearby correct thing, teaching the "blind spot" lesson).
- Track all 5 in a **local, uncommitted** file `FLAW-LEDGER.local.md` (add it to `.gitignore`). The ledger records: what, where, sprint planted, sprint to harvest, the failing test that will expose it.
- Harvest each flaw in a later sprint as an in-PR arc with real commits: naive state → RED failing test commit → fix commit. At least 2 flaws harvest in S13.
- After all 5 are harvested, commit the revealed ledger as `docs/sprints/flaw-ledger.md` in S15 and reference it in the retrospective.

# BOOTSTRAP (do this before Sprint 1)

1. Create `C:\Users\Owner\Desktop\perch`, `git init`, set local git identity.
2. `gh repo create elirc/perch --private --source . --push` (initial commit = governance docs only).
3. First commit contents: `README.md` (what Perch is, how the course works), `LEARNER-GUIDE.md` (how a junior should study each PR: read order — issue → commits in order → inline comments → debate thread → exercises), `CONTRIBUTING.md` (the working agreements below, written as team rules), `docs/adr/ADR-0000-course-charter.md`, issue templates + PR template (PR template includes a Definition of Done checklist), `.github/workflows/ci.yml`, `.gitignore` (include `FLAW-LEDGER.local.md`).
4. Create **15 milestones** (`Sprint 01` … `Sprint 15`) and labels: `sprint-01`…`sprint-15`, `phase-mvp`, `phase-full`, `teaching:concept`, `teaching:pitfall`, `teaching:exercise`, `enhancement`, `bug`, `adr`.
5. Write `docs/curriculum/SPEC.md` (product spec, personas, full data model, the 15-sprint plan with goals + deliverables per sprint) and `docs/sprints/sprint-01.md` … `sprint-15.md` playbooks (each: goal, scope in/out, teaching focus, planned artifacts, exercises). Commit these to the repo — the learner may read them; only the flaw ledger stays local.
6. Create the private `FLAW-LEDGER.local.md` with all 5 flaws decided up front.

# PER-SPRINT RITUAL (repeat 15 times, no shortcuts)

1. **Branch before code:** `git checkout -b sprint-NN-short-slug` from up-to-date main.
2. **Issues:** create one stakeholder story issue ("As a recruiter I need…", persona-voiced) plus 3–6 child task issues, all attached to the sprint's milestone with labels. Reference issue numbers in commits.
3. **Build:** pure-testable domain logic in `packages/shared` first, then API routes, then UI. Keep tests DB-less.
4. **Green gate:** `pnpm turbo run lint typecheck test build` passes locally before the PR opens, and CI passes on the PR.
5. **Ordered commits that teach:** 4–10 commits telling a story (schema → domain core + tests → API → UI → docs). Where the sprint contains a lesson, reconstruct it as real history: naive implementation commit → RED failing-test commit → fix commit. Commit bodies use the structure: what/why summary line, then `Why this way:`, `Notice:`, `See also:` sections. End every commit body referencing its issue (`Refs #N`).
6. **Code comments for the learner:** use `// LEARN:` (concept worth studying), `// WHY:` (non-obvious decision), `// GOTCHA:` (trap avoided), `// TRY:` (exercise hook — "change X and watch test Y fail").
7. **ADR:** at least one `docs/adr/ADR-00NN-*.md` per sprint for the sprint's biggest decision (alternatives considered, consequences). Plus one `docs/concepts/<topic>.md` one-pager on the sprint's core concept (e.g., "fractional ordering", "IDOR", "state machines for offers").
8. **Open the PR** with a body written from a file (`gh pr create --title ... --body-file ...`): summary, screenshots/description of behavior, teaching-goals section, DoD checklist, `Closes #N` for each child issue.
9. **Inline review comments — the heart of the course:** post **8–11 inline comments** on specific lines of the diff via `gh api repos/elirc/perch/pulls/<N>/comments -f commit_id=<sha> -f path=<file> -F line=<n> -f side=RIGHT -F body=@<file>` (write bodies to temp files first; post at most 7 per invocation to avoid timeouts). Tag each: 📘 concept explainer, 🔍 review-lens (how a senior reads this code), ⚠️ pitfall, 🔗 connects-to (link to an ADR/earlier sprint). All comments post from the elirc account using persona prefixes: `[Author]`, `[Reviewer]`, `[Stakeholder]`. Include at least one short Author↔Reviewer back-and-forth (2–3 replies) per sprint.
10. **Design-debate thread:** one substantial PR comment where `[Reviewer]` challenges a real design decision, `[Author]` defends with trade-offs, and they land on a documented conclusion (sometimes the Reviewer wins and a follow-up commit changes course — do this at least 3 times across the course).
11. **Exercises:** end the PR body with 2–4 learner exercises ("delete X and make the test suite tell you why it existed", "extend the funnel report to segment by source").
12. **Merge:** squash-merge (`gh pr merge <N> --squash --delete-branch`), close the milestone, sync local main.
13. After S5: tag `v0.5.0`, create a GitHub Release with phase-1 recap notes. After S15: tag `v1.0.0` + Release.

# FINAL DELIVERABLES (Sprint 15 checklist)

- All 15 PRs merged, all milestones closed, `v0.5.0` and `v1.0.0` tagged with Releases.
- All 5 flaws harvested with RED→GREEN evidence; `docs/sprints/flaw-ledger.md` committed and revealed.
- `docs/COURSE-RETROSPECTIVE.md`: what the learner should have absorbed sprint-by-sprint, the flaw ledger story, suggested further exercises.
- `docs/runbooks/` (deploy, backup/restore, incident), one written postmortem of a simulated incident.
- README updated with final architecture diagram (ASCII or Mermaid) and study guide pointer.
- Seed script so `pnpm seed && pnpm dev` shows a convincing demo org.

# QUALITY BAR

- This is a real product, not scaffolding theater: features must actually work end-to-end with the dev database (Prisma + local Postgres) even though CI is DB-less.
- TypeScript strict, no `any` escape hatches without a `// WHY:` justification.
- Every sprint's teaching artifacts are the deliverable — a PR with great code but thin comments/ADR/debate is a failed sprint.
- Keep persona voices distinct: Author is pragmatic, Reviewer is skeptical and standards-driven, Stakeholder cares about recruiter outcomes and dates.

Begin now: bootstrap the repo, write SPEC.md and the 15 playbooks, decide the 5 flaws, then execute Sprint 1 through Sprint 15 sequentially to completion.
