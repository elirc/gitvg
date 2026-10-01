# Sprint 01 — Foundation: Monorepo, Tooling, CI, Walking Skeleton

**Branch:** `sprint-01/foundation` · **Size:** S/M · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** From empty repo to a walking skeleton: DB → API → UI thin slice, full tooling, green CI, and the teaching infrastructure (templates, ADRs) every later sprint depends on.

---

## Phase A — Setup

Issues to create:
1. `Scaffold pnpm + Turborepo monorepo with apps/web, apps/api, and shared packages`
2. `Walking skeleton: countries reference data flows DB → API → UI`
3. `CI pipeline: typecheck, lint, test, build on every PR + branch protection`
4. `Repo governance: PR template, CONTRIBUTING.md, ADR process`

## Phase B — Commit sequence

| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `chore: initialize pnpm workspace and turborepo` | `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.gitignore`, `.nvmrc` |
| 2 | `chore: add shared tsconfig, eslint, and prettier presets` | `packages/config/*` — strict TS, flat ESLint config |
| 3 | `feat(api): scaffold fastify app with /health endpoint` | `apps/api` — server bootstrap, env validation with Zod at boot |
| 4 | `feat(web): scaffold next.js app shell` | `apps/web` — App Router, Tailwind, placeholder layout |
| 5 | `feat(db): add prisma with Country model and docker-compose postgres` | `packages/db` — schema, first migration, `docker-compose.yml` |
| 6 | `feat(db): seed script with 30 countries` | currency code, date format, name per country |
| 7 | `feat(shared): Country zod schema as the API contract` | `packages/shared` — proves FE/BE shared-validation pattern |
| 8 | `feat(api): GET /api/v1/countries endpoint` | typed route, response parsed through shared schema |
| 9 | `feat(web): render countries list from api` | fetch + render in the shell — **the walking skeleton is alive** |
| 10 | `test: unit tests in each package + vitest wiring` | one meaningful test per package |
| 11 | `ci: github actions — typecheck, lint, test, build` | **[fix-later-in-PR]** commit 11 is pushed with a deliberately failing lint error so the learner sees red CI on the PR timeline |
| 12 | `fix: satisfy lint — remove unused import` | CI goes green; teaching beat: never merge red |
| 13 | `chore: husky + lint-staged pre-commit hooks` | |
| 14 | `docs: PR template, CONTRIBUTING, ADR template` | `.github/PULL_REQUEST_TEMPLATE.md`, `CONTRIBUTING.md`, `docs/adr/0000-template.md` |
| 15 | `docs: ADR-0001 monorepo, ADR-0002 REST over GraphQL/tRPC` | |
| 16 | `docs: curriculum note for sprint 01` | `docs/curriculum/sprint-01.md` |

## Phase C — Draft PR

Title: `Sprint 01 — Foundation & walking skeleton`.
"How to review this PR" order: `turbo.json` → `packages/config` → `packages/db/schema.prisma` → `packages/shared` → `apps/api` → `apps/web` → `.github/workflows` → docs.

## Phase D — Teaching comments (12)

| On | Comment |
|----|---------|
| `pnpm-workspace.yaml` | 📘 concept: why a monorepo; the dependency direction rule (apps → packages, never reverse) |
| `turbo.json` | 📘 concept: task graph, caching; what `dependsOn: ["^build"]` means |
| `packages/config/tsconfig.base.json` | 🔍 review-lens: `strict: true` non-negotiable; each flag's bug class |
| `apps/api/src/env.ts` | ⚠️ pitfall: crash at boot on bad env, not at first request; Zod as env parser |
| `apps/api/src/server.ts` | 📘 concept: separating `build()` from `listen()` so tests can boot the app |
| `schema.prisma` (Country) | 🔍 review-lens: why ISO-3166 code is the PK, not a serial id |
| `docker-compose.yml` | 📘 concept: disposable local infra; volume vs ephemeral data |
| `packages/shared/country.ts` | 🔗 connects: this schema is the contract — ADR-0002; both sides import it |
| `apps/web` fetch code | ⚠️ pitfall: server component fetch vs client fetch; where the URL comes from |
| `.github/workflows/ci.yml` | 📘 concept: required checks as a contract; job parallelism |
| commit 11→12 diff | 🔍 review-lens: note the red→green CI on the timeline — this is deliberate; read the commit messages |
| `CONTRIBUTING.md` | 🔗 connects: the conventions every later sprint follows |

## Phase E — Planted debate

**Thread: "Should `packages/shared` hold Zod schemas or Prisma-generated types?"**
- Option A: generate types from Prisma — single source of truth, zero drift.
- Option B: hand-written Zod in `shared` — runtime validation, no DB coupling leaking to the frontend.
- **Resolution:** B. Zod is the *API contract*; Prisma types are the *storage shape*; they will diverge (soft-delete fields, computed fields). Cites ADR-0002. No resolution commit needed.

## Phase F/G — Finalize

- Squash message: `feat(sprint-01): monorepo foundation, walking skeleton, CI (closes #1 #2 #3 #4)`
- Post-merge: enable **branch protection** on `main` (required checks + no direct pushes) — screenshot it into the Sprint Recap discussion, since settings aren't visible in the repo.
- Deferred issues: none expected.

**Recap "one big idea":** make the second feature cheap — skeleton first, features later.
