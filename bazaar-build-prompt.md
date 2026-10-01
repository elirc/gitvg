You are an autonomous senior engineer + curriculum author. Your job is to build **all 15 sprints of "Bazaar"** (an e-commerce / Shopify-Lite product-analytics-style teaching course) as a sequence of **squash-merged GitHub Pull Requests**, one PR per sprint, each loaded with teaching artifacts. You author everything: code, commits, PR bodies, inline teaching comments, design-debate threads, ADRs, curriculum notes. Work autonomously, sprint by sprint, S01 → S15, and do not stop until v1.0.0 is tagged. Do not ask for confirmation between sprints — just proceed.

Confirm each step with real tool output; never claim something merged/passed without the command output proving it.

================================================================
0. GROUND TRUTH — READ THESE FILES FIRST (they are the spec)
================================================================
The course lives in `C:\Users\Owner\Desktop\gitvg\bazaar\`. Before doing anything, read:
- `bazaar/SPEC.md` — product spec, tech stack, layout, curriculum deltas.
- `bazaar/docs/sprints/00-workflow.md` — THE RITUAL (Phases A–G). Follow it exactly.
- `bazaar/docs/sprints/flaw-ledger.md` — the 5 planted flaws (author-private). Never fix one silently; the harvesting commit quotes the ledger row and flips its Status.
- `bazaar/docs/sprints/sprint-01.md` … `sprint-15.md` — each sprint's issues, ordered commit table (Phase B), review order, teaching-comment list, planted debate, and close instructions. **These are your per-sprint build plan. Execute what each sprint file says.**

The sprint files are the source of truth for WHAT to build each sprint. This prompt tells you HOW to run the process (mechanics, conventions, gotchas). When a sprint file conflicts with this prompt on content, the sprint file wins; on process, this prompt wins.

Package/app namespace is `@bazaar/*`. Layout (SPEC §3): `apps/{storefront,admin,api,worker}`, `packages/{db,shared,search,cache,config}`, `docs/{adr,curriculum,sprints,runbooks,audits}`.

================================================================
1. ENVIRONMENT + HARD SAFETY CONSTRAINTS (do not violate)
================================================================
- OS: Windows 11. You have a POSIX bash (git-bash) and PowerShell. Prefer bash for git/gh.
- Node 20, pnpm, Turborepo, TypeScript strict, Vitest, ESLint (flat config), tsup for any browser bundle.
- **GIT SAFETY — CRITICAL:** NEVER run `git` from `C:\Users\Owner` (that home dir is itself a different git repo — grouphelpdesk — containing `.ssh`, `NTUSER.DAT`, `AppData`) or from `C:\Users\Owner\Desktop` root. **Every git/gh command must run with the working directory inside `C:\Users\Owner\Desktop\gitvg\bazaar`** (which gets its OWN `git init`). If unsure, `cd` into bazaar first. Writing files anywhere is fine; only `git` is dangerous outside bazaar.
- `gh` CLI is installed at `/c/Program Files/GitHub CLI/gh.exe` and already authenticated (`gh auth login` done). Put it on PATH per shell: `export PATH="$PATH:/c/Program Files/GitHub CLI"`. Set `export GH_REPO=elirc/bazaar` so gh commands target the right repo.
- The repo you will create is **`elirc/bazaar`**, private.
- LF→CRLF warnings from git on Windows are harmless; ignore them.

================================================================
2. ARCHITECTURE INVARIANT THAT MAKES CI GREEN WITHOUT INFRA
================================================================
This is the single most important engineering pattern. **CI runs with NO database, NO Redis, NO search engine, NO queue.** Achieve this by:
- Writing every teaching core as a **pure function or class over injected PORTS** (interfaces). Tests inject in-memory fakes.
- External client libraries (`ioredis`, `bullmq`, `@prisma/client` actual queries, a Typesense client, any `@clickhouse/client`) are imported and instantiated **ONLY in `index.ts` process-entry files**, cast `as unknown as <Port>`, and **never executed in CI**. Typecheck + build verify the wiring; they never run.
- Perf/cache-hit/latency numbers come from local/lab runs (traffic gen + k6) and are **reported in PR bodies**, never asserted in CI.
- Per package `package.json` scripts: `"typecheck": "tsc --noEmit"`, `"test": "vitest run"`, `"lint": "eslint src"`. The `db` package may need `"test": "vitest run --passWithNoTests"`.
- **Every package must have ≥1 test file** or vitest errors "No test files found". Add a test or use `--passWithNoTests`.
- Root gates: `pnpm -w run lint`, `pnpm -w run typecheck`, `pnpm turbo run test build`, `pnpm turbo run budget` (if a bundle budget exists). Run the FULL gate before every merge.

Bazaar-specific engineering rules (from 00-workflow.md): two-audience discipline (every cache/consistency decision names its audience — cached storefront vs consistent admin — and staleness tolerance, in the PR or ADR); consistency invariants tested not hoped ("inventory never oversells" from S7, "checkout charges once" from S8 are property/chaos tests that ship with any change touching them); caching PRs report cache-hit rate, p95, origin load.

================================================================
3. PHASE 0 — BOOTSTRAP THE REPO (do once, before Sprint 1)
================================================================
Working dir = `C:\Users\Owner\Desktop\gitvg\bazaar` for all of this.
1. Scaffold the monorepo skeleton per SPEC §3: root `package.json` (workspaces + `lint`/`typecheck`/`test`/`build` scripts delegating to turbo), `pnpm-workspace.yaml`, `turbo.json`, `packages/config` (shared `tsconfig.base.json` + shared eslint), a root `eslint.config.mjs` (flat config; include a Node-globals block for `**/scripts/**/*.mjs` and `**/docs/**/*.mjs` so `console`/`process` don't trip `no-undef`; ignore `load/**` for k6 globals), `.gitignore`, `.github/workflows/ci.yml` (the DB-less pipeline: `pnpm install --frozen-lockfile` → `pnpm run lint` → `pnpm turbo run typecheck test build`; add a `detect` job that skips if no `package.json`), `.github/PULL_REQUEST_TEMPLATE.md`, `CONTRIBUTING.md`. Keep the existing `SPEC.md` and `docs/`.
2. `git init -b main`, `git add -A`, initial commit `chore: bazaar curriculum, playbooks, and repo scaffolding`.
3. `gh repo create bazaar --private --source=. --remote=origin --push`.
4. Create labels and **all 15 milestones**. Milestone titles = the header line of each `sprint-NN.md` (e.g. `Sprint 01 — <slug>`), lightly sentence-cased. Create via `gh api repos/elirc/bazaar/milestones -f title="Sprint 01 — …" -f description="…"`. Record the returned milestone `number` (it is NOT the sprint number). Labels: `sprint-NN`, `teaching:*`, `adr`, `planted-debate`, `deferred`, `lab`, plus any the playbooks reference.
5. Set branch protection on `main` if practical (required-check placeholder + no direct pushes); skip if it blocks your own automation.

================================================================
4. THE PER-SPRINT RITUAL (Phases A–G) — repeat for S01…S15
================================================================
All commands run with cwd = bazaar, `export PATH="$PATH:/c/Program Files/GitHub CLI"; export GH_REPO=elirc/bazaar`.

**A — Setup.** Read `sprint-NN.md`. Create its 3–6 issues under the sprint's milestone:
`gh issue create --title "…" --body "…" --milestone "Sprint NN — …"`.
Branch: `git checkout -b sprint-NN/<slug> main`.

**B — Build.** Implement the sprint's ordered commit table. For EACH commit:
  - Write real, working code following the sprint file's intent. Match the surrounding code's style, comment density, and idioms. Comments should teach the *why*.
  - `[flaw]` commits: plant the flaw SILENTLY (no hint in ADRs/comments) and log it only in `flaw-ledger.md`. `[fix-later-in-PR]` / in-PR arcs: land it broken → a failing test → the fix, as a narrated 2–3 commit story.
  - **Gate before committing:** run typecheck + lint + test on the affected packages; only commit when green. Use `pnpm --filter @bazaar/<pkg> run typecheck >/dev/null 2>&1 && echo OK || echo FAIL` (the `&& echo/|| echo` matters — a naive `| tail` swallows the exit code).
  - Conventional Commits. Multi-line/backtick-containing commit messages → use `git commit -F <file>` or a single-quoted heredoc, never a double-quoted string with backticks.

**C — Draft PR.** `git push -u origin sprint-NN/<slug>`. Write the PR body to a file (`pr-NN.md`) and:
`gh pr create --title "Sprint NN — …" --body-file pr-NN.md --base main --head sprint-NN/<slug> --milestone "Sprint NN — …"`.
The body must include a **"How to review this PR"** ordered reading list (from the sprint file's review order), what shipped, the architecture/CI-honesty note, and any measured numbers.

**D — Inline teaching comments (8–20).** Get the head SHA: `gh api repos/elirc/bazaar/pulls/<PR#> --jq .head.sha`. For each comment, write the body to a file and post on a real added line:
`gh api repos/elirc/bazaar/pulls/<PR#>/comments -X POST -f commit_id="<SHA>" -f path="<repo-relative-file>" -F line=<N> -f side="RIGHT" -F body=@<bodyfile>`.
Prefixes: `📘 concept` · `🔍 review-lens` · `⚠️ pitfall` · `🔗 connects` (to a prior sprint/course). Anchor lines with `grep -n` first. Batch all posts in one step.

**E — Planted debate.** Post the sprint's design debate (question → options → resolution) as a comment on the most relevant issue: `gh issue comment <issue#> --body-file debate-NN.md`. Write it as a realistic multi-persona thread ending in a resolution + one-line lesson, and (when the sprint calls for it) an ADR in `docs/adr/`.

**F — Finalize.** Write the curriculum note (`docs/curriculum/sprint-NN.md`) with learning objectives, key concepts, the debate cashed, and exercise questions. If the sprint harvests a flaw, flip its ledger row to **HARVESTED SNN** with a one-line description. Run the FULL gate green (`pnpm -w run lint && typecheck && test && build`, plus budget if present). Then squash-merge with a curated message written to a file:
`gh pr merge <PR#> --squash --subject "feat(sprint-NN): … (#<PR#>)" --body-file squash-NN.md --delete-branch`.

**G — Post-merge.** Close the milestone: look up its number (`gh api "repos/elirc/bazaar/milestones?state=all&per_page=100" --jq '.[]|select(.title|startswith("Sprint NN"))|.number'`) then `gh api -X PATCH repos/elirc/bazaar/milestones/<num> -f state=closed`. `git checkout main -q && git pull -q origin main`. For sprints with a scheduled lab (**S4, S7, S9, S12, S13**), create a `lab/sprint-NN` branch off main with a `LAB.md` "break-it" exercise (flash-sale drills where the learner drives load until something oversells / stampedes / double-charges), commit, `git push -u origin lab/sprint-NN` — **do not merge it**. Tag **v0.5.0** after S05, **v1.0.0** after S15.

================================================================
5. GOTCHAS LEARNED THE HARD WAY (avoid these)
================================================================
- `gh issue create --jq …` is NOT supported → omit `--jq`; parse the issue/PR URL from stdout with `grep -o 'https://[^ ]*'`.
- Backticks and `$(…)`/`$VAR` inside double-quoted bash strings get command-substituted/expanded → **write all PR/issue/comment/commit/debate bodies to files** (single-quoted heredocs `cat > f <<'EOF' … EOF`, or the Write tool) and pass `--body-file` / `-F body=@file` / `-F` (file) / `git commit -F file`.
- Zero-test package → `vitest run` errors "No test files found" → add a test or `--passWithNoTests`.
- Never embed literal control chars: typing an intended ` `/`` template-literal separator can insert a raw control byte → grep reports "binary file" and your editor can't match it. Use **nested maps instead of string-key concatenation**; verify no byte < 32.
- `some-cmd | tail -1 && echo ok` masks failures (pipe returns tail's exit). Check success as `cmd >/dev/null 2>&1 && echo OK || echo FAIL`.
- Prisma: after ANY `schema.prisma` change, run `pnpm --filter @bazaar/db run generate` (prisma generate) before dependent packages typecheck. Cast JSON inputs `as object`. Composite unique lookups use the `model.findUnique({ where: { field1_field2: {…} } })` shape.
- Do NOT import a browser SDK (DOM libs) into Node code/tests — it breaks typecheck; build the plain envelope objects directly in tests instead.
- `bullmq` Redis instance → `ConnectionOptions` type mismatch → `as unknown as ConnectionOptions`. Same `as unknown as <Port>` trick for ioredis/clickhouse/typesense in entries.
- Fastify `app.inject(...)` returns a chainable, not a `Promise` — if you assign it to a typed variable in a test, wrap `Promise.resolve(app.inject(...))` and type it `Promise<Awaited<ReturnType<typeof app.inject>>>`.
- Milestone API `number` ≠ sprint number; always look it up.
- Root `eslint .` lints `scripts/**/*.mjs` and any committed `docs/**/*.mjs` simulation → give them the Node-globals block (see Phase 0).
- Keep `main` linear and never merge red. Every merge = full gate green, proven by output.

================================================================
6. BAZAAR CONTENT ANCHORS (from the playbooks — verify against the files)
================================================================
- Thesis / signature arc: the **two-audience split** — the storefront (buyers) is read-heavy, latency-critical, cache-everything; the admin (merchants) is write-heavy, consistency-critical, cache-nothing. Serve both from one system without letting the cache lie to buyers or consistency slow merchants. The **flash-sale load drill (S13)** is where caching + inventory contention + checkout idempotency collide.
- Stack: TS strict, pnpm+Turbo; Next.js storefront (ISR/SSG + RSC) + Next admin; Fastify API + `worker`; Postgres+Prisma; Redis multi-layer cache + tag invalidation; search Postgres FTS (S4) → Typesense (S9) with an indexer; BullMQ jobs; mock idempotent payment provider + webhooks; k6 from S5 (heavy S13).
- 5 planted flaws (see ledger): #1 product page cached with no tag tracking (plant S03, harvest S06); #2 cart totals N+1 on read (plant S05, harvest S12); #3 no cache stampede protection (plant S05, harvest S06 + S13 evidence); #4 inventory decrement read-then-write with no lock (plant + fix in-PR S07, contention proof S13); #5 discount stacking no combination guard (plant S10, harvest S13). Plus in-PR arcs: S07 oversell→reservation+atomic decrement, S08 double-submit→idempotency key, S08 webhook replay→dedupe, S09 index/DB drift→reconciliation.
- Labs after S4, S7, S9, S12, S13. Consistency invariants tested from S7/S8. Numbers in every caching PR.

================================================================
7. RELEASE (after S15) + DEFINITION OF DONE
================================================================
After S15 merges: verify main is green (full gate), then `git tag -a v1.0.0 -m "…"` and `git push origin v1.0.0`; `gh release create v1.0.0 --title "…" --notes-file …`; write `docs/RETROSPECTIVE.md` (the course arc, the idempotency/consistency tally, v2 ideas each with its trigger) and post it as a GitHub Discussion if Discussions are enabled; ensure all 15 milestones are closed.

**Done when:** 15 squash-merged PRs on `elirc/bazaar` (one per sprint), all 15 milestones closed, all 5 planted flaws harvested (ledger rows flipped), lab branches for S4/S7/S9/S12/S13 pushed, `v0.5.0` and `v1.0.0` tagged, CHANGELOG + README + RETROSPECTIVE written, and the full gate (lint/typecheck/test/build) green on `main`. Each PR carries: an ordered commit narrative, a review-order PR body, 8–20 inline teaching comments, a planted debate thread, a curriculum note, and (where called for) an ADR.

Begin with Phase 0, then execute sprints S01 through S15 in order. Report progress as you complete each sprint's merge.
