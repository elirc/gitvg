# Meridian — Global Employment Platform

> **Snapshot note (2026-10-06):** Meridian was planned here, but this repository holds no Meridian code, no `elirc/meridian` repository exists, and the flaw ledger in `docs/sprints/` still lists every row as `planned`. The same EOR domain was later built as the Atlas course in C#/.NET ([elirc/atlas](https://github.com/elirc/atlas)). Apart from `docs/` and `tools/`, each top-level folder in this repository is a snapshot copy of a separate repository under `github.com/elirc/` (`astra/` lives on as `elirc/gitvg-astra`).

## Project Spec & 15-Sprint Upskilling Curriculum

**Version:** 1.0 · **Date:** 2026-07-09 · **Repo:** `gitvg`

---

## 1. Purpose

This project has two goals, and the second one is the real one:

1. **Product goal:** Build a functional clone of a global employment platform in the mold of Velocity Global's Pebl — an Employer of Record (EOR) / global HR system for hiring, onboarding, paying, and managing employees and contractors across countries.
2. **Learning goal:** Use the build as a structured curriculum that takes a junior software engineer to mid/senior level. Every sprint is a GitHub Pull Request engineered as a teaching artifact: heavily annotated code, Architecture Decision Records (ADRs), planted review discussions, and explicit competency targets.

The product is the textbook. The PRs are the chapters.

> **Note on cloning:** We clone the *functionality and domain* (EOR workflows, payroll, time off, compliance), not Velocity Global's branding, visual design, copy, or assets. The product is named **Meridian** and gets its own identity.

---

## 2. Product Overview

Meridian lets a company ("Client Org") hire and manage a global workforce without owning legal entities in every country.

**Core personas:**

| Persona | Description |
|---|---|
| **Org Admin** | Owns the client org account; billing, settings, user management |
| **HR Manager** | Hires, onboards, approves time off/expenses, runs payroll |
| **Employee (EOR)** | Full-time worker employed via Meridian in their country |
| **Contractor** | Independent worker who submits invoices |
| **Meridian Ops** (internal) | Platform-side admin who reviews compliance, runs pay cycles |

**Core domains (mapped from the Pebl feature set):**

- Global hiring & onboarding (quote → offer → contract → onboarded)
- Employee & contractor management (profiles, documents, employment records)
- Time off (policies, accruals, requests, approvals)
- Payroll (pay cycles, multi-currency, payslips)
- Expenses & reimbursements
- Contractor invoicing & payments
- Compliance (country requirements, document expiry, audits)
- Reporting & analytics (headcount, cost, trends)

---

## 3. Tech Stack (JS/TS throughout)

| Layer | Choice | Why (teaching rationale) |
|---|---|---|
| Language | **TypeScript** (strict) | Industry default; type design is a core mid-level skill |
| Monorepo | **pnpm workspaces + Turborepo** | Teaches package boundaries, shared code, build pipelines |
| Frontend | **Next.js (App Router) + React 19** | Server/client component tradeoffs, routing, data fetching |
| UI | **Tailwind CSS + shadcn/ui** | Component composition without design-system bikeshedding |
| Client state/data | **TanStack Query** + React context | Cache invalidation, optimistic updates |
| Forms/validation | **React Hook Form + Zod** | Shared validation schemas FE↔BE — a real architecture lesson |
| API | **Node.js + Fastify** (REST) | Explicit backend layer; middleware, DI, error handling |
| ORM/DB | **Prisma + PostgreSQL** | Migrations, indexing, transactions, N+1 awareness |
| Background jobs | **BullMQ + Redis** | Queues, idempotency, retries (payroll, emails) |
| Real-time | **Server-Sent Events → WebSockets** | Progressive complexity in sprint 11 |
| Auth | **Session cookies + RBAC** (hand-rolled first, then hardened) | Juniors must understand auth before using a library |
| Testing | **Vitest** (unit/integration), **Playwright** (E2E), **Supertest** (API) | Test pyramid in practice |
| CI/CD | **GitHub Actions** | Every PR gated by lint, typecheck, tests |
| Infra (late) | **Docker Compose**, deploy to Railway/Fly/Render | Prod-readiness in sprints 13–15 |
| Observability | **Pino logs, OpenTelemetry, Sentry** | Sprint 15 |

**Monorepo layout:**

```
gitvg/
├── apps/
│   ├── web/          # Next.js frontend
│   └── api/          # Fastify backend
├── packages/
│   ├── db/           # Prisma schema, client, seeds
│   ├── shared/       # Zod schemas, types, constants (FE+BE)
│   ├── config/       # eslint, tsconfig, prettier presets
│   └── ui/           # shared React components (extracted ~sprint 6)
├── docs/
│   ├── adr/          # Architecture Decision Records
│   ├── runbooks/     # added in sprint 15
│   └── curriculum/   # per-sprint learning notes
├── .github/
│   ├── workflows/
│   └── PULL_REQUEST_TEMPLATE.md
└── SPEC.md           # this file
```

---

## 4. The Upskilling Framework

### 4.1 Every sprint = one PR

Each sprint lands as a single feature branch → PR → squash-merge to `main`. The PR is the unit of learning.

**Branch naming:** `sprint-NN/short-description` (e.g. `sprint-03/employee-crud`)
**Commits:** Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`) — commit history within the branch tells the story of *how* the feature was built, in a realistic order (schema → API → UI → tests → polish).

### 4.2 Required PR artifacts (every sprint)

1. **PR description** using the template: context, approach, screenshots/recordings, tradeoffs considered, what's deliberately deferred.
2. **Teaching comments** — 10–25 inline PR review comments on the diff explaining *why*, not *what*: "We validate here instead of the route handler because…", "This index exists because this query…". These are the highest-value artifact.
3. **≥1 planted review discussion** — a deliberate design decision left open in the PR with a comment thread showing how a senior would debate it (e.g. "soft delete vs hard delete — here's the tradeoff, here's why we chose X").
4. **ADR** when an architectural decision is made (`docs/adr/NNNN-title.md`, Michael Nygard format).
5. **Curriculum note** (`docs/curriculum/sprint-NN.md`): learning objectives, key concepts, 3–5 exercise questions ("What breaks if two requests approve the same time-off request simultaneously?"), and further reading links.
6. **Tests** meeting the sprint's stated coverage target.
7. **Green CI** — no PR merges red.

### 4.3 Competency ladder

Each sprint explicitly targets skills from this matrix. By sprint 15 every column has been exercised.

| Competency | Junior has | Mid/Senior adds | Taught in sprints |
|---|---|---|---|
| Code quality | Working code | Readable, reviewable, idiomatic code | All |
| Data modeling | Basic tables | Normalization, constraints, migrations, indexing | 2, 3, 6, 7, 13 |
| API design | CRUD endpoints | Consistent contracts, pagination, versioning, errors | 3, 4, 9 |
| Security | "Auth works" | Threat modeling, RBAC, OWASP top 10 | 2, 13 |
| Async/distributed | Promises | Queues, idempotency, retries, race conditions | 7, 8, 10, 11 |
| Money & time | Floats and Date() | Decimal math, currencies, time zones, accrual logic | 6, 7, 9 |
| Testing | Happy-path units | Test pyramid, integration, E2E, testing strategy | 1, 5, and all |
| Frontend architecture | Components render | State/cache design, forms, optimistic UI, a11y, i18n | 3, 4, 6, 14 |
| Performance | "It works locally" | Profiling, N+1, caching, load testing | 12, 13 |
| Operations | Deploys via tutorial | CI/CD, observability, incident response, runbooks | 1, 5, 15 |
| Communication | Commit messages | PR narratives, ADRs, design docs, review skills | All |

### 4.4 Definition of Done (every sprint)

- [ ] All acceptance criteria pass
- [ ] Typecheck, lint, unit + integration tests green in CI
- [ ] E2E test(s) added/updated for the primary user flow (sprint 5 onward)
- [ ] Teaching comments + curriculum note written
- [ ] ADR written if an architectural decision was made
- [ ] Seed data updated so the feature is demoable after `pnpm seed`
- [ ] No `any` types, no skipped tests, no TODOs without linked issues

---

## 5. Domain Model (reference)

Core entities introduced progressively across sprints:

```
Organization ─┬─ User (role: ADMIN | HR_MANAGER | EMPLOYEE | CONTRACTOR)
              ├─ Worker ─┬─ EmploymentRecord (country, salary, currency, status)
              │          ├─ Document (contract, ID, visa; expiry tracking)
              │          ├─ TimeOffBalance / TimeOffRequest
              │          ├─ ExpenseReport ── ExpenseItem
              │          ├─ Payslip
              │          └─ Invoice (contractors) ── InvoiceLine
              ├─ TimeOffPolicy (per country/org)
              ├─ PayCycle ── PayrollRun ── PayrollEntry
              ├─ ComplianceChecklist ── ComplianceItem (per country)
              ├─ Notification / ActivityEvent
              └─ AuditLog (append-only)

Country (reference data: currency, holidays, statutory leave, notice periods)
```

**Worker lifecycle state machine** (introduced sprint 4):
`DRAFT → OFFER_SENT → CONTRACT_SIGNED → ONBOARDING → ACTIVE → (OFFBOARDING → TERMINATED)`

---

# PHASE 1 — MVP (Sprints 1–5)

**MVP definition:** An HR manager can sign up an org, hire a worker in another country through a guided onboarding flow, see them on a dashboard, and manage their basic record. Deployed and demoable.

---

## Sprint 1 — Foundation: Monorepo, Tooling, CI, Walking Skeleton

**Theme:** *A senior engineer's first week — make everything after this easy.*

### Scope
- pnpm + Turborepo monorepo with `apps/web`, `apps/api`, `packages/db`, `packages/shared`, `packages/config`
- Next.js app renders a placeholder shell; Fastify API serves `GET /health` and `GET /api/v1/countries`
- Prisma + PostgreSQL (Docker Compose for local dev) with a single `Country` reference table + seed script (~30 countries with currency, date format)
- Shared Zod schema for `Country` consumed by both web and api — proves the shared-package pattern
- ESLint (flat config), Prettier, strict tsconfig, husky + lint-staged pre-commit hooks
- GitHub Actions: typecheck, lint, test, build on every PR; branch protection on `main`
- `PULL_REQUEST_TEMPLATE.md`, `CONTRIBUTING.md` (branch/commit conventions), ADR template + ADR-0001 (monorepo) & ADR-0002 (REST over GraphQL/tRPC)
- Vitest wired in all packages with one real test each

### Out of scope
Auth, any business feature, deployment.

### Learning objectives
- Why monorepos; package boundaries and dependency direction (apps depend on packages, never the reverse)
- Walking skeleton: end-to-end thin slice (DB → API → UI) before any feature
- CI as a contract; why branch protection exists
- Environment variable hygiene (`.env.example`, validation with Zod at boot)

### Planted review discussion
"Should `shared` contain Zod schemas or generated types from Prisma? Discuss the coupling tradeoff." (Resolution: Zod is the source of truth for API contracts; Prisma types stay in `db`.)

### Acceptance criteria
- `pnpm i && pnpm db:up && pnpm db:seed && pnpm dev` gives a working web+api locally in <5 min from clean clone
- `/api/v1/countries` returns seeded data rendered in the web shell
- CI green; a deliberately broken commit in PR history shows CI failing, then fixed (teaching moment)

**Size:** ~S/M · ~15–25 files

---

## Sprint 2 — Auth, Organizations & RBAC

**Theme:** *Security is a feature you build first, not bolt on.*

### Scope
- Signup flow: create `Organization` + first `User` (ADMIN); login/logout with **session cookies** (httpOnly, sameSite, secure), sessions stored in Postgres
- Password hashing with `argon2`; rate limiting on auth endpoints
- RBAC: `ADMIN`, `HR_MANAGER`, `EMPLOYEE`, `CONTRACTOR` roles; Fastify decorator/guard pattern (`requireRole(...)`); route-level + resource-level checks (users only see their own org — **multi-tenancy via `orgId` scoping on every query**)
- Invite flow: admin invites HR manager by email (token-based; email is console-logged for now, real email in sprint 10)
- Frontend: auth pages, session context, protected routes/layouts, logged-in shell with role-aware nav
- Middleware: request logging (Pino), centralized error handler with typed error classes → consistent JSON error envelope `{ error: { code, message } }`
- ADR-0003: sessions vs JWT (choose sessions; document why)

### Learning objectives
- Auth fundamentals by hand: hashing, sessions, CSRF posture, cookie flags
- Multi-tenancy as a query-scoping discipline; what an IDOR bug looks like (show one in a teaching comment, with the test that catches it)
- Error handling architecture: throw typed errors deep, translate once at the edge
- OWASP top 10 awareness pass

### Planted review discussion
"Sessions in Postgres vs Redis vs JWT — what actually matters at our scale?" Plus a planted **security bug in an early commit** (org scoping missing on one endpoint) fixed in a later commit with a regression test — the PR narrative walks through discovering it.

### Acceptance criteria
- Two seeded orgs; users of org A can never read org B data (integration tests prove it)
- Role matrix test: each endpoint × role → expected 200/403
- Auth E2E happy path (Playwright) — first E2E in repo

**Size:** M/L

---

## Sprint 3 — Worker Management (Employees & Contractors)

**Theme:** *Boring CRUD done excellently is what separates mid from junior.*

### Scope
- `Worker` + `EmploymentRecord` models (type: EMPLOYEE | CONTRACTOR; country, job title, start date, salary amount + currency, status DRAFT/ACTIVE)
- API: full REST resource — `GET /workers` (cursor pagination, filtering by country/type/status, search by name, sorting), `POST`, `GET /:id`, `PATCH`, `DELETE` (**soft delete** with `deletedAt`)
- Shared Zod schemas: create/update DTOs with per-field rules (salary > 0, ISO country codes, start date sanity)
- Frontend: workers list page (table with pagination/filters/search, URL-synced state), worker detail page, create/edit forms (React Hook Form + Zod resolver), delete with confirmation
- TanStack Query patterns established: query key conventions, cache invalidation on mutate, loading/error/empty states as reusable components
- `AuditLog` (append-only): every worker mutation writes who/what/when/before/after — introduced here, reused forever

### Learning objectives
- REST resource design: idempotency of PATCH, status codes, pagination contract (why cursor > offset)
- Validation lives in one place and runs on both sides
- Form state vs server state vs URL state — three different things
- Soft delete tradeoffs; audit logging as a cross-cutting concern

### Planted review discussion
"Offset vs cursor pagination" with a benchmark comment; "should salary live on Worker or EmploymentRecord?" (Answer: EmploymentRecord — salary changes over time; foreshadows payroll.)

### Acceptance criteria
- CRUD E2E flow; pagination/filter integration tests; audit log rows asserted in tests
- List of 1,000 seeded workers stays responsive (seed script upgraded with faker)

**Size:** L

---

## Sprint 4 — Hiring & Onboarding Flow

**Theme:** *State machines and multi-step UX — the heart of the product.*

### Scope
- **Hire wizard** (multi-step form): role & country → compensation (with a simple "employment cost estimate" = salary × country multiplier from reference data) → worker personal details → review & send offer
- Worker lifecycle state machine: `DRAFT → OFFER_SENT → CONTRACT_SIGNED → ONBOARDING → ACTIVE`, implemented as an explicit transition map (no ad-hoc status writes anywhere; single `transitionWorker(id, event)` service with allowed-transition validation + audit)
- Contract generation: Handlebars template per employment type → rendered HTML contract stored as a `Document`; "sign" is a stub button (real flow later)
- `Document` model + file upload (local disk adapter behind a `StorageService` interface — swapped to S3-compatible in sprint 8): passport/ID upload with type/size validation
- Onboarding checklist per worker (auto-generated from country reference data: e.g. tax form, ID, bank details) — worker can't go ACTIVE until required items complete
- Employee-facing view: invited worker logs in (role EMPLOYEE), sees their own onboarding checklist, uploads docs

### Learning objectives
- Modeling workflows as explicit state machines; why "just update the status column" causes bugs
- Multi-step form architecture: draft persistence, step validation, resumability
- File upload security (MIME sniffing, size limits, never trusting filenames); interface-first design (StorageService) for later swap
- Designing for two personas on one data model

### Planted review discussion
"XState vs a hand-rolled transition map?" (Choose hand-rolled; document when a library earns its keep.)

### Acceptance criteria
- Full hire→onboard E2E: HR hires, worker logs in, uploads doc, completes checklist, goes ACTIVE
- Invalid transitions rejected with tests (e.g. DRAFT → ACTIVE directly = 409)
- Contract HTML renders with correct interpolated data

**Size:** L/XL (the big MVP sprint)

---

## Sprint 5 — MVP Dashboard, E2E Suite & First Deploy

**Theme:** *Shipping is a skill. An MVP isn't done until someone can use it.*

### Scope
- **Dashboard** (landing page post-login): headcount by country (map or bar), workers by status, pending onboarding tasks, recent activity feed (from AuditLog)
- Global navigation/UX pass: breadcrumbs, empty states, error boundaries, 404/500 pages, loading skeletons, toast system
- Seed script v2: one realistic demo org, 25 workers across 8 countries in mixed lifecycle states — `pnpm demo` gives a demoable product
- Playwright E2E suite consolidated: auth, hire flow, worker CRUD, dashboard smoke — run in CI with a real Postgres service container
- **Deploy**: Dockerfiles for web + api; deploy to Railway/Fly/Render with managed Postgres; GitHub Actions deploy job on merge to `main`; `/health` + `/ready` endpoints; env config documented
- ADR-0005: deployment platform choice
- `README.md` v1: what/why/how-to-run/architecture diagram (Mermaid)

### Learning objectives
- E2E strategy: what deserves an E2E test vs integration vs unit (write the strategy doc)
- Docker fundamentals; build-time vs runtime env
- Release engineering: what "deployable on every merge" changes about how you work
- Dashboard queries: first taste of aggregation SQL (GROUP BY) — foreshadows sprint 12

### Planted review discussion
"Should the dashboard hit 5 endpoints or 1 aggregate endpoint?" (Choose 1 aggregate; discuss BFF pattern.)

### Acceptance criteria
- **MVP demo script passes end-to-end on the deployed URL**: signup → hire → onboard → dashboard reflects it
- CI: PR pipeline <8 min; merge auto-deploys
- Lighthouse pass ≥85 on dashboard

**Size:** M/L · **🏁 MVP COMPLETE**

---

# PHASE 2 — Full Product (Sprints 6–15)

---

## Sprint 6 — Time Off: Policies, Accruals, Approvals

**Theme:** *Business rules, date math, and the bugs that live in time zones.*

### Scope
- `TimeOffPolicy` (per org+country): annual allowance, accrual method (upfront vs monthly), carryover rules; seeded statutory defaults per country
- `TimeOffBalance` per worker per year; monthly accrual computed by a scheduled job (node-cron for now, BullMQ repeatable in sprint 7)
- Request flow: worker requests dates (working days calc using country holidays reference data) → HR approves/rejects → balance deducted; overlapping-request prevention; cancellation with balance restoration
- Approval as a reusable pattern: generic `Approval` model (subject type/id, approver, status, note) — **reused** by expenses (S8) and invoices (S9)
- UI: worker's balance + request calendar; HR approval inbox; team time-off calendar view
- Optimistic updates with rollback on the approve/reject actions (TanStack Query showcase)
- All dates as date-only strings/UTC discipline documented; `date-fns` only, no moment

### Learning objectives
- Date/time correctness: date-only vs timestamp, TZ pitfalls, working-day calculations
- Encoding business rules as pure, unit-testable functions (`calculateAccrual`, `workingDaysBetween`) separated from IO
- Concurrency: two approvals racing → solved with a DB transaction + status precondition (`UPDATE ... WHERE status = 'PENDING'`); test proves it
- Designing a reusable abstraction (Approval) at the right time — rule of three discussion

### Acceptance criteria
- Property-based tests (fast-check) on accrual math; holiday-aware day counts verified against fixtures
- Race-condition regression test; E2E request→approve flow

**Size:** L

---

## Sprint 7 — Payroll Engine v1

**Theme:** *Money, background jobs, and idempotency — the senior-engineer crucible.*

### Scope
- **Money discipline first:** all amounts as integer minor units (cents) + currency code; `Money` utility in `shared` with typed arithmetic; ESLint rule banning float math on money; migration of sprint-3 salary fields — a real **data migration** with backfill script
- `PayCycle` (org + country group, monthly), `PayrollRun` (state machine: DRAFT → CALCULATING → REVIEW → APPROVED → PROCESSING → COMPLETED/FAILED), `PayrollEntry` per worker (gross, deductions via simple per-country % rules from reference data, employer costs, net)
- **BullMQ + Redis** introduced: run calculation as a queued job with progress, retries with backoff, and **idempotency keys** (re-running a calculation never double-creates entries)
- Payslip generation: `Payslip` record + rendered HTML (PDF in sprint 9); employee can view own payslips
- Multi-currency: salaries in local currency; org-level report converts to org base currency via a seeded static rate table (`ExchangeRate`, dated) — live rates deferred, interface ready
- HR flow: create run → review entries (edit adjustments: bonus/deduction line items) → approve → "process" (simulated payment marks entries PAID)
- Payroll immutability: COMPLETED runs are frozen; corrections happen via adjustment entries in the next run (accounting mindset)

### Learning objectives
- Why floats break money; minor units; currency conversion rounding rules (banker's rounding discussion)
- Queue architecture: job lifecycle, retries, idempotency, exactly-once vs at-least-once
- Data migrations on live data: expand → backfill → contract pattern
- Immutable financial records + compensating entries

### Planted review discussion
"Idempotency: unique constraint vs check-then-insert vs Redis lock — which and why?" Plus planted rounding bug (sum of rounded ≠ rounded sum) found via test.

### Acceptance criteria
- Golden-file tests: fixture workers → exact expected payroll output per country
- Kill the worker mid-run in a test → re-run completes with no duplicates
- E2E: create run → approve → employee sees payslip

**Size:** XL (flagship sprint)

---

## Sprint 8 — Expenses & Reimbursements

**Theme:** *Reinforcement sprint — the learner leads, the patterns repeat.*

### Scope
- `ExpenseReport` → `ExpenseItem` (category, date, amount+currency, receipt); statuses DRAFT → SUBMITTED → APPROVED/REJECTED → REIMBURSED
- Receipt uploads: **StorageService swapped to S3-compatible** (MinIO locally, R2/S3 in prod) — the sprint-4 interface pays off; signed URLs for secure access; thumbnail generation in a BullMQ job (sharp)
- Reuses: Approval model (S6), Money (S7), audit log (S3)
- Reimbursement integration: approved expenses automatically become line items on the worker's next payroll run (cross-domain event: `expense.approved` → payroll listener) — introduce a **lightweight in-process event bus** with an outbox-pattern discussion in the ADR
- Policy limits: per-category monthly caps per org; violations flag for review rather than block
- UI: worker expense submission (multi-item form with per-line receipt upload), HR approval inbox extended, expense report detail

### Learning objectives
- Recognizing and reusing existing patterns instead of re-inventing (the meta-skill)
- Object storage, signed URLs, media processing pipelines
- Event-driven decoupling between domains; outbox pattern awareness (implemented simply, documented thoroughly)
- Image handling: EXIF stripping, thumbnails, content-type validation

### Curriculum twist
This PR's teaching comments are written as a **review dialogue**: "junior" implementation commits followed by "senior review" refactor commits, showing before/after on 3 deliberately mediocre-first implementations.

### Acceptance criteria
- Approved expense appears on next payroll run (integration test across domains)
- Signed-URL access control test (other org's user gets 403 even with URL guess)
- E2E submit→approve→see-on-payslip

**Size:** M/L

---

## Sprint 9 — Contractor Invoicing & Payments

**Theme:** *Documents, PDFs, webhooks, and integrating with third parties you don't control.*

### Scope
- `Invoice` → `InvoiceLine` for contractors: contractor creates invoice (or auto-generated monthly from their contract rate), submits → HR approves → payment
- **PDF generation** (Playwright/Chromium render of an HTML template or `@react-pdf/renderer` — ADR decides): invoices and sprint-7 payslips both get real PDFs, generated in a BullMQ job, stored via StorageService
- **Mock payment provider**: build a tiny `payments-simulator` package that mimics a Stripe-like API (create payout, async status, **webhooks with HMAC signatures**); the api consumes it like a real third party
- Webhook receiver endpoint: signature verification, replay protection (event id dedupe), out-of-order handling; payment status transitions PENDING → PROCESSING → PAID/FAILED with retries on FAILED
- Invoice numbering: gapless sequential per org (the classic concurrency problem — solved and tested)
- Contractor portal view: their invoices, statuses, PDFs

### Learning objectives
- Integrating third-party APIs: adapter pattern, sandbox thinking, never trusting external state
- Webhook security & reliability: signatures, idempotent handlers, dead-letter handling
- PDF pipelines; templates as code
- Gapless sequences vs UUIDs — when each matters (legal/accounting requirements)

### Planted review discussion
"Poll the provider vs rely on webhooks?" (Both: webhooks + reconciliation poll — belt and suspenders; discuss why.)

### Acceptance criteria
- Webhook signature tampering test → 401; duplicate delivery test → single state change
- Concurrent invoice creation test → sequential numbers, no gaps/dupes
- PDF golden-file snapshot tests

**Size:** L

---

## Sprint 10 — Compliance, Documents & Email Notifications

**Theme:** *Scheduled work, email infrastructure, and features that run when nobody's looking.*

### Scope
- `ComplianceChecklist`/`ComplianceItem` per worker generated from country reference rules (visa required?, contract type constraints, mandatory benefits list); Meridian Ops role reviews and marks compliant
- Document expiry tracking: documents get `expiresAt` (visas, permits); **daily BullMQ repeatable job** scans for expiring docs (30/14/3-day thresholds) → creates notifications + emails
- **Email infrastructure**: `EmailService` with provider adapter (Resend/SES-compatible; dev = local preview via nodemailer + mailpit in Docker); React Email templates; all sends queued, retried, logged in `EmailLog`
- Wire emails into existing flows retroactively: invites (S2), offer sent (S4), time-off decisions (S6), payslip ready (S7) — a **cross-cutting refactor** showing how to retrofit a concern
- **Feature flags**: simple DB-backed flag service (`flags.isEnabled(org, 'compliance')`) — compliance module ships dark, enabled per org; discuss trunk-based development
- Ops-facing admin area (internal role) — first internal tooling surface

### Learning objectives
- Scheduled/background work: cron semantics, catch-up on missed runs, monitoring jobs
- Transactional email done right: queueing, templates, deliverability basics, logging
- Feature flags & progressive delivery; shipping dark
- Retrofitting cross-cutting concerns without a big-bang rewrite

### Acceptance criteria
- Time-travel tests (fake timers) prove expiry thresholds fire once each, exactly
- Mailpit shows correctly rendered emails for all 5 flows in dev
- Flag off = zero UI/API surface for compliance module (tested)

**Size:** M/L

---

## Sprint 11 — Notifications & Real-Time Activity

**Theme:** *Real-time systems and event-driven architecture.*

### Scope
- Formalize the S8 event bus: typed domain events (`worker.hired`, `timeoff.requested`, `payroll.completed`, `document.expiring`, …) with a registry; every domain emits
- `Notification` model: per-user, generated from events by preference rules; unread counts; mark-read semantics
- **In-app real-time**: SSE endpoint streams notifications; frontend notification bell with live updates, connection recovery, and offline catch-up (last-event-id) — ADR discusses SSE vs WebSocket vs polling and why SSE wins here
- Activity feed v2: org-wide filterable timeline built on events (replaces the S5 audit-log query)
- Notification preferences page: per-category in-app/email toggles
- Load-shedding discussion: what happens at 10k connected clients (documented, not built)

### Learning objectives
- Event-driven design: events as facts, projections, eventual consistency (notifications lag mutations — and that's fine)
- SSE mechanics: keep-alives, reconnection, backpressure basics
- Fan-out patterns; preference resolution
- Designing the write path (events) separately from read paths (feed, notifications, badges)

### Acceptance criteria
- Two-browser E2E: HR approves in one, worker's bell updates live in the other
- Reconnect test: kill connection, mutate, reconnect → missed notifications delivered
- Every existing domain emits its events (checklist tested)

**Size:** M/L

---

## Sprint 12 — Reporting & Analytics

**Theme:** *SQL depth, caching, and making data useful.*

### Scope
- Reports module: **headcount** (by country/type/time, with month-over-month trend), **workforce cost** (payroll + expenses + invoices, converted to base currency, by country/month), **time-off utilization**, **onboarding funnel** (time-in-stage, conversion)
- Raw SQL (Prisma `$queryRaw`) for aggregations — juniors graduate from ORM-only: window functions, CTEs, date bucketing, `FILTER` clauses; each query annotated in teaching comments
- **Caching layer**: Redis cache-aside for report endpoints with explicit TTL + event-driven invalidation (payroll completed → bust cost report); cache stampede protection discussed
- Charts (per `dataviz` conventions): trend lines, stacked bars by country, funnel — a small `packages/ui` chart kit wrapping Recharts
- **CSV export**: streamed (not buffered) export endpoints for every report; BullMQ job + email link for large exports
- Date-range/timezone-correct filtering (org timezone setting introduced)

### Learning objectives
- Real SQL: aggregation, window functions, query plans (`EXPLAIN ANALYZE` walkthrough in curriculum note)
- Caching: cache-aside, TTL vs invalidation, stampede, "the two hard problems"
- Streaming responses in Node; memory-safe exports
- Data visualization judgment: choosing chart forms, avoiding chartjunk

### Acceptance criteria
- Report numbers reconcile with source-of-truth fixtures (golden tests)
- Cached report p95 < 50ms; invalidation test (complete payroll → report reflects it)
- 100k-row CSV export streams under constant memory (tested with heap sampling)

**Size:** L

---

## Sprint 13 — Performance, Security & Hardening

**Theme:** *The senior sweep — find and fix what the previous 12 sprints got wrong on purpose and by accident.*

### Scope
- **Performance audit**: enable Prisma query logging → find and fix N+1s (several were left in deliberately, tracked in a private list); add missing indexes with before/after `EXPLAIN` evidence; dashboard/list endpoint p95 targets set and met
- **Load testing**: k6 scripts for the top 5 endpoints; establish baseline, document capacity; fix the top 2 bottlenecks found
- **Security audit sprint**: dependency audit + Renovate bot; rate limiting extended (per-user, per-endpoint budgets); security headers (helmet/CSP); input fuzzing pass on public endpoints; secrets scan in CI (gitleaks); session hardening review; write `SECURITY.md` + threat model doc for the payroll flow
- **Frontend performance**: bundle analysis, route-level code splitting, image optimization, React re-render audit (React DevTools profiler walkthrough) — Lighthouse ≥90 on key pages
- Database: connection pooling config, statement timeouts, slow-query log
- Error budget: define SLOs for api (`/health` uptime, p95 latency) ahead of sprint 15 monitoring

### Learning objectives
- Profiling methodology: measure → hypothesize → fix → prove (every fix in this PR shows before/after numbers)
- Index design; reading query plans
- Load testing and capacity thinking
- Practical appsec: the audit checklist a senior runs before "production-ready" is uttered

### Curriculum twist
The PR description opens with the **audit report** (findings ranked by severity), and each commit fixes one finding — teaching juniors how remediation work is structured and communicated.

### Acceptance criteria
- Documented before/after: every fixed N+1 and index with query-plan evidence
- k6 baseline report committed; top-5 endpoints meet stated p95 under stated load
- Zero high/critical `pnpm audit` findings; gitleaks green in CI

**Size:** L

---

## Sprint 14 — Accessibility, i18n & UX Polish

**Theme:** *Global product, global users — craft and inclusivity.*

### Scope
- **Accessibility audit & fix**: axe-core in Playwright (CI-gated), keyboard-nav pass on every flow (hire wizard, approvals, tables), focus management in dialogs/wizards, ARIA on custom components, color-contrast fixes, skip links, reduced-motion support — WCAG 2.1 AA target
- **i18n**: `next-intl` (or equivalent) with en + es + de; all UI strings externalized (codemod-assisted extraction — teaching moment on mechanical refactors); locale-aware **dates, numbers, and currency formatting** via `Intl.*` everywhere (removes hand-rolled formatters); RTL smoke check documented as future work
- Per-user locale setting; language switcher; pseudo-localization mode for finding hardcoded strings/overflow
- UX polish backlog burn-down: consistent empty/loading/error states, table density options, mobile-responsive pass on the 5 core flows, dark mode via CSS variables + `prefers-color-scheme`
- Component library consolidation: extract duplicated UI into `packages/ui` with Storybook (interaction tests for the 10 core components)

### Learning objectives
- Accessibility as engineering: semantics, focus, testing — not a checklist afterthought
- i18n architecture: string extraction, ICU message format (plurals/genders), locale data via `Intl`
- Systematic refactoring at scale (100+ files touched safely: codemods, snapshot safety nets)
- Design-system thinking: when to extract, how Storybook documents components

### Acceptance criteria
- axe: zero critical/serious violations on all routes (CI-enforced)
- Full hire flow completable with keyboard only (E2E test using only key presses)
- Switching to `es` localizes UI strings + all date/number/currency formats; pseudo-locale shows no hardcoded strings on core pages

**Size:** L

---

## Sprint 15 — Production Readiness & v1.0 Release

**Theme:** *Operating software, not just writing it.*

### Scope
- **Observability**: structured logging with request ids end-to-end (web → api → jobs); OpenTelemetry traces (api routes, Prisma, BullMQ) exported to a hosted backend; Sentry on web + api with release tagging and source maps; metrics dashboard (request rate/latency/errors, queue depth, job failure rate)
- **Alerting**: alerts on SLO breach (from S13), queue backlog, job failure spikes, error-rate jump — routed to email/Slack webhook
- **Ops hardening**: graceful shutdown (drain requests + jobs), health vs readiness semantics finalized, DB backup/restore procedure (tested restore!), migration-safety policy for deploys (expand/contract, never breaking), zero-downtime deploy verified
- **Runbooks** (`docs/runbooks/`): payroll run stuck, queue backlog, webhook provider outage, DB restore, rollback procedure — each with symptoms/diagnosis/remediation
- **Incident drill**: deliberately break staging (kill Redis mid-payroll); write a real postmortem using a blameless template — the postmortem is a PR artifact
- Release engineering: version tagging, `CHANGELOG.md` (generated from conventional commits), staging vs production environments, deploy gates
- Final docs: architecture overview refresh, onboarding guide ("new engineer productive in one day"), curriculum index linking all 15 sprint notes
- 🎉 Tag `v1.0.0`

### Learning objectives
- The three pillars (logs/traces/metrics) and how they connect via correlation ids
- SLOs, alerting philosophy (page on symptoms, not causes)
- Incident response & blameless postmortems
- Deploy safety: migrations, rollbacks, graceful shutdown

### Acceptance criteria
- A request can be traced web→api→job→email in the tracing UI by request id
- Simulated incident: alert fires, runbook resolves it, postmortem committed
- Restore drill: staging restored from backup, verified with smoke E2E
- `v1.0.0` tagged; demo script from S5 (extended to all features) passes on production

**Size:** L · **🏁 v1.0 SHIPPED**

---

## 6. Sprint Sequencing Summary

| # | Sprint | Phase | Size | Headline skills |
|---|---|---|---|---|
| 1 | Foundation & walking skeleton | MVP | S/M | Monorepo, CI, tooling |
| 2 | Auth, orgs & RBAC | MVP | M/L | Security, multi-tenancy |
| 3 | Worker management | MVP | L | REST, validation, CRUD craft |
| 4 | Hiring & onboarding | MVP | L/XL | State machines, uploads, wizards |
| 5 | Dashboard, E2E & deploy | MVP | M/L | E2E strategy, Docker, shipping |
| 6 | Time off | Full | L | Date math, business rules, races |
| 7 | Payroll engine | Full | XL | Money, queues, idempotency |
| 8 | Expenses | Full | M/L | Reuse, object storage, events |
| 9 | Invoicing & payments | Full | L | PDFs, webhooks, integrations |
| 10 | Compliance & email | Full | M/L | Cron, email infra, feature flags |
| 11 | Notifications & real-time | Full | M/L | Events, SSE, fan-out |
| 12 | Reporting & analytics | Full | L | SQL, caching, streaming |
| 13 | Performance & security | Full | L | Profiling, load tests, appsec |
| 14 | A11y, i18n & polish | Full | L | Accessibility, i18n, refactoring |
| 15 | Production readiness | Full | L | Observability, incidents, release |

**Deliberate curriculum arcs:**
- **Build → reuse → harden:** patterns introduced (S2–7), reused by the learner (S8–12), then audited and hardened (S13–15).
- **Sync → async → real-time:** plain request/response (S1–6) → queues (S7–10) → events/streaming (S11).
- **Local → deployed → operated:** localhost (S1–4) → deployed (S5) → observed and on-call-ready (S15).
- **Planted flaws:** small, tracked imperfections (a missing index, an N+1, a mediocre abstraction) are intentionally left in early sprints and harvested as teaching material in S8 and S13.

---

## 7. Git/GitHub Workflow (summary — full workflow doc comes next)

- `main` is protected, always deployable; squash-merge only; linear history
- One PR per sprint from `sprint-NN/description`; conventional commits within the branch preserved in the PR for narrative, squashed on merge
- PR template sections: **Context · Approach · Screenshots/Recording · Tradeoffs · Deferred · Learning objectives · How to review this PR** (suggested reading order of files!)
- Labels: `sprint-N`, `phase-mvp`/`phase-full`, `teaching:security`, `teaching:performance`, etc.
- GitHub Issues: each sprint gets a milestone; deferred items become linked issues immediately (no orphan TODOs)
- GitHub Discussions (or issue threads) for the planted design debates, linked from PRs
- CI required checks: typecheck, lint, unit+integration, E2E (S5+), axe (S14+), gitleaks (S13+)
- Releases: tag per phase completion (`v0.5.0` after S5, `v1.0.0` after S15) with generated changelogs

---

## 8. Open Questions (decide before Sprint 1)

1. **Solo-authored teaching repo vs pair workflow?** Are you authoring all PRs for juniors to *read*, or will juniors author some sprints with you reviewing? (S8 and S13 are designed to flip to learner-led if desired.)
2. **Hosting budget:** Railway/Fly/Render all work; pick one before S5.
3. **Real email + storage providers** (Resend? R2?) or keep everything simulated? Spec assumes real-but-cheap from S8/S10.
4. **Course packaging:** should `docs/curriculum/` eventually become a public README-driven course? Affects how polished the notes need to be.
