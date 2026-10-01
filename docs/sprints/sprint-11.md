# Sprint 11 — Notifications & Real-Time Activity

**Branch:** `sprint-11/notifications-realtime` · **Size:** M/L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** Formalize the event system into a typed registry every domain emits into, build per-user notifications with preference rules, and deliver them live over SSE with reconnection and catch-up. The write path (events) and read paths (feed, bell, badges) are designed separately — the sprint's core lesson.

---

## Phase A — Setup

Issues:
1. `Typed domain-event registry; every domain emits`
2. `Notification model: generation rules, unread counts, mark-read`
3. `SSE stream: live bell updates, reconnection, last-event-id catch-up`
4. `Activity feed v2: org-wide filterable timeline from events`
5. `Notification preferences: per-category in-app/email toggles`

## Phase B — Commit sequence

| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(shared): domain-event registry — typed catalog with zod payload schemas` | `worker.hired`, `timeoff.requested`, `timeoff.decided`, `payroll.completed`, `expense.approved`, `invoice.paid`, `document.expiring`, … one file, exhaustive |
| 2 | `refactor(api): S8 event bus consumes the registry — emit() is now type-checked` | harvests half the S8 flaw: events are contracts now |
| 3 | `feat(db): Event table — events are persisted facts, then fanned out` | the other half: bus writes to DB in the emitter's transaction, dispatcher reads from table — outbox-lite; ADR-0011 |
| 4 | `refactor(api): every domain emits — checklist sweep commit` | commit body contains the emit-coverage table (domain × events) |
| 5 | `feat(db): Notification model + generation rules (event → recipients)` | rules resolve recipients per event type (approver, subject worker, org admins) |
| 6 | `feat(api): notification endpoints — list, unread count, mark-read, mark-all` | mark-read is idempotent; cursor pagination via S3 helper |
| 7 | `feat(api): SSE endpoint — per-user stream, keep-alive, last-event-id catch-up` | |
| 8 | `feat(web): notification bell — live updates, reconnect with backoff, offline catch-up` | EventSource wrapper hook; unread badge |
| 9 | `feat(web): notification center panel + mark-read interactions` | |
| 10 | `feat(api+web): notification preferences — per-category in-app/email toggles` | email path routes through S10 EmailService; closes S10 deferred issue |
| 11 | `feat(web): activity feed v2 — org timeline with filters, built on Event table` | replaces the S5 audit-log dashboard query |
| 12 | `test(api): recipient-resolution table tests per event type` | |
| 13 | `test(api): SSE — connect, receive, disconnect, reconnect with last-event-id → missed items delivered` | |
| 14 | `test(e2e): two-browser — HR approves in one, worker's bell updates live in the other` | Playwright two-context test — the showpiece |
| 15 | `docs: ADR-0011 SSE over WebSockets; load-shedding notes (10k clients, documented not built)` | |
| 16 | `docs: curriculum note sprint 11` | |

## Phase C — Draft PR

"How to review": registry (1) → persistence (3) and its ADR → recipient rules (5) → SSE server (7) → client hook (8) → the two-browser E2E (14).
PR body diagrams the flow: `mutation → Event row (same tx) → dispatcher → Notification rows → SSE push / email`.

## Phase D — Teaching comments (~16)

Key placements:
- registry file — 📘 events are a public contract; adding one is an API change; zod payloads make consumers safe
- Event-table-in-transaction — 📘 outbox-lite: the fact is durable the instant the mutation commits; the S8 in-process bus could drop events on crash — 🔗 quotes the S8 ADR's named failure window, now closed
- dispatcher — ⚠️ at-least-once fan-out: notification creation is idempotent per (eventId, userId)
- eventual consistency — 📘 the bell may lag the mutation by a beat, and that's correct; what must be synchronous (the mutation) vs what must not (the fan-out)
- recipient rules — 🔍 review-lens: authorization applies to *notifications too* — a notification must never leak data its recipient can't read
- SSE keep-alive — ⚠️ proxies kill idle connections; comment ping every 25s
- last-event-id — 📘 resumable streams: the client tells the server where it stopped; the Event table makes catch-up a query
- EventSource reconnect hook — 📘 the browser reconnects for free; your job is catch-up and backoff-on-error
- two-browser E2E — 🔍 how to test real-time honestly: two contexts, one asserts on the other's action

## Phase E — Planted debate

**Thread: "SSE vs WebSockets vs polling for the bell?"**
- Polling: simplest, but 30s latency or wasteful tightness.
- WebSockets: bidirectional — but we have nothing to send client→server; adds upgrade/proxy/scaling complexity.
- SSE: one-directional push over plain HTTP, auto-reconnect, last-event-id built in.
- **Resolution:** SSE. Rule taught: *choose the weakest primitive that meets the requirement.* WebSocket trigger documented (typing indicators / collaborative editing). → ADR-0011.

## Phase F/G — Finalize

- Squash: `feat(sprint-11): typed events, notifications, SSE real-time (closes #…)`
- Deferred issues: digest emails (daily rollup); mobile push; per-org notification rules admin.
- Flaw ledger: **S8 in-process-bus flaw harvested (commits 2–3) — mark closed.** S15 revisits durability once more under process-restart drills.

**Recap "one big idea":** separate the write path from the read paths — persist facts once, project them many ways (feed, bell, badge, email).
