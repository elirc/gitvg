# Sprint 05 — MVP Dashboard, E2E Suite & First Deploy

**Branch:** `sprint-05/dashboard-deploy` · **Size:** M/L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** Ship the MVP. Dashboard, UX/navigation pass, demo seed, consolidated E2E suite in CI, Dockerized deploy with auto-deploy on merge. Ends with tag `v0.5.0`.

---

## Phase A — Setup

Issues:
1. `Dashboard: headcount by country, workers by status, pending onboarding, recent activity`
2. `Global UX pass: nav, breadcrumbs, empty/error/404/500 states, toasts, skeletons`
3. `Demo seed: 1 realistic org, 25 workers, 8 countries, mixed lifecycle states`
4. `E2E suite in CI with Postgres service container`
5. `Deploy: Dockerfiles, hosting, auto-deploy on merge, health/ready endpoints`

## Phase B — Commit sequence

| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(api): GET /dashboard — single aggregate endpoint` | GROUP BY queries: headcount by country, status counts, pending onboarding, recent audit events (see debate) |
| 2 | `feat(web): dashboard page — stat tiles, country bars, status donut, activity feed` | chart conventions per dataviz guidance; loading skeletons |
| 3 | `feat(web): global nav, breadcrumbs, error boundaries, 404/500 pages` | |
| 4 | `feat(web): toast system + consistent empty states` | |
| 5 | `feat(db): pnpm demo — curated demo org seed` | 25 workers, 8 countries, every lifecycle state represented |
| 6 | `test(e2e): consolidate suite — auth, hire flow, worker crud, dashboard smoke` | shared fixtures: logged-in contexts per role |
| 7 | `ci: e2e job with postgres service container + playwright report artifact` | |
| 8 | `feat: Dockerfiles for web and api (multi-stage builds)` | 📘 build-time vs runtime env split |
| 9 | `feat(api): /ready endpoint (DB check) distinct from /health` | |
| 10 | `ci: deploy job — auto-deploy on merge to main` | provider per ADR-0005 |
| 11 | `docs: ADR-0005 deployment platform` | |
| 12 | `docs: README v1 — what/why/quickstart + mermaid architecture diagram` | |
| 13 | `docs: e2e testing strategy — what deserves e2e vs integration vs unit` | `docs/testing-strategy.md` |
| 14 | `docs: curriculum note sprint 05` | |

## Phase C — Draft PR

"How to review" order: dashboard endpoint SQL → dashboard UI → UX commits → E2E fixtures (the login-context pattern) → Dockerfiles → deploy workflow → strategy doc.
PR body includes the **MVP demo script** (numbered clicks) and a screen recording.

## Phase D — Teaching comments (~14)

Key placements:
- aggregate endpoint — 📘 BFF thinking: 1 round trip vs 5; who owns the shape the UI needs
- GROUP BY queries — 🔗 first aggregation SQL; sprint 12 goes much deeper — **[flaw]** dashboard queries have no caching and recompute on every load (harvested in S12/S13)
- error boundaries — ⚠️ a render crash without a boundary blanks the whole app
- E2E fixtures — 📘 authenticate once per role via API, reuse storage state; never log in through the UI in every test
- service container — 📘 real Postgres in CI beats mocks; test-DB lifecycle
- multi-stage Dockerfile — 📘 builder vs runner; image size; non-root user
- `/health` vs `/ready` — 📘 liveness vs readiness; what each gate protects — 🔗 finalized in S15
- deploy job — 🔍 review-lens: deploy only after all checks; idempotent deploys
- testing-strategy doc — 🔗 the written policy every later sprint cites in review

## Phase E — Planted debate

**Thread: "Dashboard: 5 endpoints or 1 aggregate endpoint?"**
- Five: each cacheable, independently loadable, reusable.
- One: single round trip, atomic snapshot, UI-shaped.
- **Resolution:** one aggregate (BFF pattern) — the dashboard is a *view*, not a resource. Note the revisit-trigger: if pieces need independent refresh cadence, split then. Feeds ADR discussion, no separate ADR.

## Phase F/G — Finalize

- Squash: `feat(sprint-05): MVP — dashboard, e2e suite, first deploy (closes #…)`
- **Post-merge (scripted, in order):** watch the deploy job → run the demo script against the live URL → screenshot into Sprint Recap → **tag `v0.5.0`** with generated changelog → close milestone → open Discussion "MVP retro: 5 sprints in review" linking all curriculum notes.
- Deferred issues: dashboard date-range filter; Lighthouse CI automation.
- Flaw ledger: **uncached dashboard aggregates → harvest S12 (caching) and S13 (profiling evidence).**

**Recap "one big idea":** shipping is a skill — deployable-on-every-merge changes how you build everything after.
