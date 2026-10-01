# Sprint 06 — Time Off: Policies, Accruals, Approvals

**Branch:** `sprint-06/time-off` · **Size:** L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** First deep business-rules domain: policies, monthly accruals, holiday-aware day counting, an approval workflow (built as a *reusable* Approval model), and a scripted race-condition arc.

---

## Phase A — Setup

Issues:
1. `TimeOffPolicy per org+country with statutory defaults`
2. `Balances + monthly accrual job`
3. `Request → approve/reject flow with working-day calculation`
4. `Reusable Approval model (also serves expenses S8, invoices S9)`
5. `UI: worker balance+calendar, HR approval inbox, team calendar`

## Phase B — Commit sequence

| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(db): TimeOffPolicy, TimeOffBalance, TimeOffRequest, Approval models` | Approval is generic: subjectType/subjectId/approverId/status/note |
| 2 | `feat(db): country holidays reference data + statutory policy seeds` | |
| 3 | `feat(shared): pure date utils — workingDaysBetween(range, holidays, country)` | date-only strings; date-fns; zero IO |
| 4 | `feat(shared): pure accrual math — calculateAccrual(policy, month)` | upfront vs monthly; carryover rules |
| 5 | `test(shared): property-based tests on accrual + working-day math` | fast-check; holiday fixtures |
| 6 | `feat(api): accrual job — node-cron monthly run, idempotent per (worker, month)` | 🔗 becomes BullMQ repeatable in S7; unique constraint makes re-runs safe |
| 7 | `feat(api): request time off — overlap prevention, balance check` | |
| 8 | `feat(api): approve/reject — balance deduction on approve` | **[fix-later-in-PR]** first version reads status, then updates — the race |
| 9 | `feat(api): cancel request — balance restoration rules` | |
| 10 | `feat(web): worker view — balance card, request form, my-requests calendar` | |
| 11 | `feat(web): HR approval inbox with optimistic approve/reject` | TanStack optimistic update + rollback on error |
| 12 | `feat(web): team time-off calendar` | |
| 13 | `test(api): concurrent double-approve test — FAILS, documents the race` | commit body: two parallel approvals both deduct balance |
| 14 | `fix(api): transactional approve with status precondition` | `UPDATE … WHERE status='PENDING'` + affected-rows check; test now green |
| 15 | `docs: date-handling conventions (date-only vs timestamp, UTC discipline)` | `docs/conventions/dates.md` |
| 16 | `docs: curriculum note sprint 06` | |

## Phase C — Draft PR

"How to review" order: pure functions (commits 3–4) and their property tests **first** → schema → request/approve routes → **commits 8, 13, 14 as a story** → optimistic UI → calendars.
PR body's Tradeoffs section narrates the race-condition arc.

## Phase D — Teaching comments (~16)

Key placements:
- date-only strings — ⚠️ `new Date('2026-03-01')` timezone trap; why leave requests have no time component
- pure fns w/ zero IO — 📘 functional core, imperative shell; the testability payoff is the property tests
- property-based tests — 📘 what fast-check explores that examples miss (month lengths, leap years, DST-adjacent dates)
- accrual idempotency — 📘 unique `(workerId, period)` constraint = the job can crash and re-run safely; 🔗 idempotency goes industrial in S7
- overlap prevention — 🔍 review-lens: exclusion logic belongs in one place, tested with boundary cases (same-day start/end)
- commit 13 test — 📘 how to *write* a race: `Promise.all` two approvals against one request
- commit 14 fix — 📘 optimistic concurrency via status precondition; why affected-rows check matters; alternatives (SELECT FOR UPDATE) and when
- generic Approval — 🔗 rule of three, invoked *prospectively*: S8 and S9 are known consumers — see debate
- optimistic update — ⚠️ rollback path is the hard part; what the user sees on failure
- team calendar query — 🔍 date-range overlap SQL (`start <= :to AND end >= :from`) — the classic interval predicate

## Phase E — Planted debate

**Thread: "Generic Approval model now, or per-domain approval columns?"**
- Per-domain: simpler queries, no polymorphic subjectType/subjectId indirection.
- Generic: S8 expenses and S9 invoices both need identical approve/reject/note/audit semantics — three copies is worse.
- **Resolution:** generic, *because the roadmap makes the three consumers certain* — abstraction justified by known reuse, not speculation. Anti-YAGNI-abuse discussion is the payload.

## Phase F/G — Finalize

- Squash: `feat(sprint-06): time off — policies, accruals, approvals (closes #…)`
- Deferred issues: half-day requests; negative balances policy; manager-hierarchy routing.
- Flaw ledger: **accrual job is node-cron on one process (missed runs if down at tick) → harvested S10 when repeatable BullMQ jobs + catch-up land.**

**Recap "one big idea":** put business math in pure functions and let property tests attack it; put state changes in transactions with preconditions.
