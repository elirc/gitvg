# Sprint 02 — Auth, Organizations & RBAC

**Branch:** `sprint-02/auth-orgs-rbac` · **Size:** M/L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** Hand-rolled session auth, multi-tenant org model, role-based access control, and the error-handling architecture. Includes a scripted **security-bug discovery arc** inside the PR.

---

## Phase A — Setup

Issues:
1. `Org signup + login/logout with session cookies`
2. `RBAC: roles + route/resource guards`
3. `Multi-tenancy: org scoping on every query`
4. `Admin invites HR manager (token-based, console email)`
5. `Centralized error handling + request logging`

## Phase B — Commit sequence

| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(db): Organization, User, Session, Invite models + migration` | roles enum: ADMIN, HR_MANAGER, EMPLOYEE, CONTRACTOR |
| 2 | `feat(shared): auth DTOs — signup, login, invite schemas` | password rules live here once, used FE+BE |
| 3 | `feat(api): argon2 password hashing + signup route (org + first admin)` | |
| 4 | `feat(api): login/logout with httpOnly session cookies` | session rows in Postgres; sameSite=lax, secure in prod |
| 5 | `feat(api): auth plugin — request.user decoration + requireAuth guard` | Fastify decorator pattern |
| 6 | `feat(api): requireRole guard + role matrix on existing routes` | |
| 7 | `feat(api): worker-facing org scoping helper` | **[fix-later-in-PR]** one endpoint (invite listing) *misses* org scoping — the planted IDOR |
| 8 | `feat(api): rate limiting on auth endpoints` | |
| 9 | `feat(api): typed error classes + centralized error handler` | `{ error: { code, message } }` envelope; Pino request logging |
| 10 | `feat(api): invite flow — create token, accept, console-log email` | 🔗 real email lands in sprint 10 |
| 11 | `feat(web): signup, login pages + session context + protected layouts` | role-aware nav shell |
| 12 | `feat(web): accept-invite page` | |
| 13 | `test(api): auth integration tests with a second seeded org` | **This commit's new cross-tenant test FAILS locally** — its message says so |
| 14 | `fix(api): add org scoping to invite listing — cross-tenant read (IDOR)` | the fix + regression test; commit body explains severity and how the test caught it |
| 15 | `test(api): role-matrix table test — every endpoint × role → 200/401/403` | |
| 16 | `test(e2e): first Playwright spec — signup → login → shell` | |
| 17 | `docs: ADR-0003 sessions over JWT` | |
| 18 | `docs: curriculum note sprint 02` | |

## Phase C — Draft PR

"How to review" order: schema → shared DTOs → auth plugin/guards (commits 5–6) → **read commits 7, 13, 14 in order as a story** → error handler → web → tests.
PR body's Tradeoffs section explicitly narrates the IDOR arc and links the three commits.

## Phase D — Teaching comments (~16)

Key placements:
- `argon2` usage — 📘 why argon2id over bcrypt/scrypt/SHA; cost parameters
- cookie options — ⚠️ each flag (httpOnly/sameSite/secure/path) and the attack it blocks
- session table — 🔍 why server-side sessions enable instant revocation; 🔗 ADR-0003
- `requireRole` — 📘 route-level vs resource-level authz; why both exist
- org-scoping helper — ⚠️ **the** multi-tenant discipline: every query filters by `orgId`; what IDOR is
- commit-14 diff — 🔍 review-lens: this is what a security regression test looks like; note it asserts 404 not 403 (existence non-disclosure)
- error handler — 📘 throw typed errors deep, translate once at the edge; never leak stack traces
- rate limiter — ⚠️ credential stuffing; why auth routes get stricter budgets
- invite token — 📘 single-use, expiring, hashed at rest — same rules as passwords
- Playwright spec — 🔗 the E2E suite starts here and grows every sprint

## Phase E — Planted debate

**Thread: "Sessions in Postgres vs Redis vs stateless JWT?"**
- JWT case: no session store, horizontal scale.
- Postgres-session case: instant revocation, simpler mental model, one datastore, our scale.
- Redis case: faster, but adds infra before sprint 7 needs it.
- **Resolution:** Postgres sessions now (→ ADR-0003); note revisit-trigger: "if session reads show up in sprint-13 profiling, move to Redis."

## Phase F/G — Finalize

- Squash: `feat(sprint-02): auth, orgs, RBAC, multi-tenancy (closes #…)`
- Deferred issues: password reset flow; email verification (both filed, labeled `deferred`).
- Flaw-ledger entry: *none carried forward* — the IDOR was harvested in-PR by design.

**Recap "one big idea":** multi-tenancy is a query-writing discipline, and only tests keep you honest about it.
