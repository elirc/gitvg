# Sprint 03 — Worker Management (Employees & Contractors)

**Branch:** `sprint-03/worker-crud` · **Size:** L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** The definitive CRUD reference for the whole project: REST resource design, cursor pagination, shared validation, form architecture, soft delete, and the audit log that every later domain reuses.

---

## Phase A — Setup

Issues:
1. `Worker + EmploymentRecord data model`
2. `Workers REST API: list (paginate/filter/search/sort), create, read, update, soft-delete`
3. `Workers UI: table, detail page, create/edit forms`
4. `Append-only AuditLog on all worker mutations`
5. `Seed: 1,000 realistic workers with faker`

## Phase B — Commit sequence

| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(db): Worker + EmploymentRecord models` | type enum EMPLOYEE/CONTRACTOR; salary lives on EmploymentRecord (see debate); `deletedAt` for soft delete; indexes on `(orgId, status)`, `(orgId, countryCode)` — **[flaw]** the search-by-name query gets *no* index (harvested in sprint 13) |
| 2 | `feat(db): AuditLog model — append-only who/what/when/before/after` | |
| 3 | `feat(shared): worker DTOs — create/update/list-query schemas` | salary > 0, ISO country validation, start-date sanity; cursor + filter query schema |
| 4 | `feat(api): POST /workers + audit write` | audit as a service called inside the same transaction |
| 5 | `feat(api): GET /workers — cursor pagination, filters, search, sort` | |
| 6 | `feat(api): GET/PATCH/DELETE /workers/:id (soft delete)` | PATCH is a true partial update; DELETE sets `deletedAt`; all reads exclude deleted |
| 7 | `refactor(api): extract list-query parsing into reusable helper` | pagination contract will be reused by every list endpoint |
| 8 | `feat(web): workers table — pagination, filters, search synced to URL` | URL as state container |
| 9 | `feat(web): reusable Loading/Error/Empty state components` | |
| 10 | `feat(web): worker detail page` | |
| 11 | `feat(web): create/edit worker forms (RHF + zod resolver)` | one shared form component, two modes |
| 12 | `feat(web): delete with confirmation dialog + cache invalidation` | TanStack mutation → invalidate list + detail keys |
| 13 | `feat(db): seed v2 — 1,000 faker workers across countries/statuses` | |
| 14 | `test(api): pagination, filtering, soft-delete, audit-row assertions` | includes cross-tenant test reusing sprint-02 pattern |
| 15 | `test(e2e): worker CRUD happy path` | |
| 16 | `docs: ADR-0004 cursor pagination as the list contract` | |
| 17 | `docs: curriculum note sprint 03` | |

## Phase C — Draft PR

"How to review" order: schema → shared DTOs → API routes 4–6 → the refactor commit 7 (read its message!) → web table → forms → tests.
PR body includes a short **API contract table** (endpoint, verb, status codes, error codes) — modeling how to document a resource.

## Phase D — Teaching comments (~18)

Key placements:
- EmploymentRecord.salary — 🔗 connects: salary is temporal; sprint 7 payroll needs history; see debate thread
- `deletedAt` — 📘 soft vs hard delete; the "every read must filter" tax; where hard delete is right (GDPR)
- cursor implementation — 📘 why offset breaks under concurrent writes + gets slow; opaque cursor encoding
- list-query helper — 🔍 review-lens: the rule of three arrived early; this is deliberate — every domain lists
- audit-in-transaction — ⚠️ audit written outside the tx can lie; atomicity of record+audit
- PATCH semantics — 📘 partial update vs PUT; why `undefined` ≠ `null` in the DTO
- URL-synced table state — 📘 three kinds of state (server/form/URL); shareable links as a feature
- RHF + zod resolver — 🔗 same schema that validates the API request validates the form
- mutation → invalidation — ⚠️ the stale-cache bug class; query-key conventions established here
- seed with faker — 🔍 realistic volume changes what you notice (pagination, slow search)
- missing name index — *(no comment — this is the planted flaw; silence is deliberate)*

## Phase E — Planted debate

**Thread: "Does salary belong on Worker or EmploymentRecord?"**
- On Worker: simpler joins, one less table hop.
- On EmploymentRecord: salary changes over time; raises, currency changes, promotions are *records*, not updates — and payroll (S7) must ask "what was the salary during May?"
- **Resolution:** EmploymentRecord. Temporal data modeled as rows, not mutated columns. Resolution commit: none (built correctly from commit 1); thread exists to expose the reasoning.

**Thread 2 (short): "Offset vs cursor pagination"** — includes a pasted mini-benchmark; resolves to cursor → ADR-0004.

## Phase F/G — Finalize

- Squash: `feat(sprint-03): worker management CRUD + audit log (closes #…)`
- Deferred issues: bulk import (CSV), worker photos.
- Flaw-ledger entry: **missing index on worker name search → harvest in sprint 13.**

**Recap "one big idea":** CRUD is where craft shows — contracts, pagination, validation-in-one-place, and an audit trail are what "done" means.
