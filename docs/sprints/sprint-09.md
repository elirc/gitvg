# Sprint 09 — Contractor Invoicing & Payments

**Branch:** `sprint-09/invoicing-payments` · **Size:** L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** Integrating with a third party you don't control: a mock Stripe-like payments provider (built as its own package), HMAC-signed webhooks with replay protection, PDF generation for invoices *and* the S7 payslips, and the gapless invoice-numbering concurrency classic.

---

## Phase A — Setup

Issues:
1. `Invoice + InvoiceLine; contractor creates/submits, HR approves`
2. `payments-simulator package: Stripe-like payouts API with signed webhooks`
3. `Webhook receiver: signature verification, dedupe, out-of-order handling`
4. `PDF pipeline for invoices and payslips (BullMQ + StorageService)`
5. `Gapless per-org invoice numbering`
6. `Contractor portal: invoices, statuses, PDFs`

## Phase B — Commit sequence

| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `feat(db): Invoice, InvoiceLine, Payment models` | payment status PENDING → PROCESSING → PAID/FAILED; money in minor units |
| 2 | `feat(api): invoice CRUD — contractor drafts, submits; HR approves via Approval model` | third consumer of the S6 Approval abstraction |
| 3 | `feat(api): auto-generate monthly invoice from contractor contract rate` | BullMQ repeatable job |
| 4 | `feat(api): invoice numbering — [naive version]` | `MAX(number)+1` — **[fix-later-in-PR]**, races under concurrency |
| 5 | `test(api): concurrent invoice creation — duplicate numbers, FAILS` | |
| 6 | `fix(api): gapless numbering via per-org counter row + SELECT FOR UPDATE` | commit body compares: sequences (gaps on rollback), UUIDs (not legal-friendly), counter row (serialized but correct) |
| 7 | `feat(payments-simulator): standalone package — payouts API, async status transitions, HMAC-signed webhooks` | its own README written like third-party API docs; the learner reads it as external documentation |
| 8 | `feat(api): payments adapter — PaymentProvider interface + simulator client` | adapter pattern; api never imports simulator types directly |
| 9 | `feat(api): initiate payout on invoice approval` | |
| 10 | `feat(api): webhook receiver — HMAC verification, raw-body handling` | ⚠️ signature is computed over the raw bytes; body-parser ordering matters |
| 11 | `feat(api): webhook idempotency — event-id dedupe table + out-of-order guard` | status transitions consult the S4-style transition map; stale events ignored |
| 12 | `feat(api): reconciliation poll — hourly sweep compares local vs provider state` | belt-and-suspenders per the debate |
| 13 | `feat(api): PDF service — HTML template → PDF in a BullMQ job, stored via StorageService` | ADR-0009 decides the renderer |
| 14 | `feat(api): payslip PDFs — S7 payslips get real PDFs` | closes the S7 deferred issue — cross-sprint issue hygiene on display |
| 15 | `feat(web): contractor portal — invoice list/detail, statuses, PDF download` | |
| 16 | `feat(web): HR — invoice approval inbox + payment status board` | |
| 17 | `test(api): webhook tampering → 401; duplicate delivery → single transition; out-of-order → ignored` | |
| 18 | `test(api): PDF golden-file snapshots` | |
| 19 | `test(e2e): contractor invoice → approve → simulated payout → PAID` | |
| 20 | `docs: ADR-0009 PDF rendering approach; curriculum note` | |

## Phase C — Draft PR

"How to review": payments-simulator README **first** (treat it as vendor docs) → adapter → webhook receiver (commits 10–11) → numbering story (4→5→6) → PDF pipeline → portal.
PR body includes a **sequence diagram** (Mermaid): approve → payout → webhook → reconciliation.

## Phase D — Teaching comments (~18)

Key placements:
- simulator-as-package — 📘 building a fake with the same failure modes as the real thing (latency, retries, out-of-order webhooks) is how you test integrations honestly
- PaymentProvider interface — 🔗 adapter pattern, third appearance (storage S4/S8, now payments); swapping to real Stripe later = one file
- raw-body HMAC — ⚠️ the classic bug: JSON re-serialization breaks signatures; verify bytes, then parse
- dedupe table — 📘 at-least-once delivery is the contract; your handler makes it exactly-once-in-effect
- out-of-order guard — 📘 webhooks are not ordered; state machine decides if an event is stale, not arrival time
- reconciliation poll — 📘 webhooks *and* polling: eventual consistency needs a repair loop; 🔗 same pull-based-reconciliation lesson as S8's debate
- counter-row locking — 📘 SELECT FOR UPDATE serializes exactly the contention point and nothing else; ⚠️ lock ordering and deadlocks in two sentences
- PDF in a job — 🔗 same lesson as S8 thumbnails: never render heavy artifacts in a request handler
- golden-file PDFs — 🔍 how to snapshot binary-ish output (hash the rendered HTML, not the PDF bytes)

## Phase E — Planted debate

**Thread: "Poll the provider vs rely on webhooks?"**
- Webhooks only: real-time, but deliveries fail silently; provider retries end.
- Polling only: reliable but slow and rate-limited.
- **Resolution:** both — webhooks for latency, hourly reconciliation for truth. Rule taught: *webhooks are an optimization; polling is the guarantee.*

## Phase F/G — Finalize

- Squash: `feat(sprint-09): contractor invoicing, payments, PDFs (closes #…)`
- Closes S7 deferred payslip-PDF issue — call this out in the recap (issues are promises).
- Deferred issues: partial payments; credit notes; real payment provider integration.
- Flaw ledger: no new entries.

**Recap "one big idea":** you don't control third parties — verify signatures on raw bytes, dedupe events, ignore stale ones, and reconcile with a poll.
