# Sprint 13 — Performance, Security & Hardening

**Branch:** `sprint-13/hardening` · **Size:** L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** The senior sweep. This PR uses a special format: it opens with an **audit report** ranking findings by severity, and then **each commit fixes exactly one finding** with before/after evidence. Every remaining flaw-ledger entry is harvested here.

---

## Phase A — Setup (differs from the ritual)

1. Milestone + a single umbrella issue per track: `Performance audit`, `Security audit`, `Frontend performance`, `Load testing`.
2. **The audit happens before any code**: run Prisma query logging against the demo seed, k6 against the top endpoints, `pnpm audit`, gitleaks, Lighthouse, and axe spot checks. Write `docs/audits/2026-sprint-13-audit.md` — findings ranked P1→P4, each with evidence and a proposed fix.
3. The audit doc is **commit 1** and the PR body's opening section. Findings deliberately include the planted flaws (S3 index, contract-template escaping) *rediscovered by the tooling* — the ledger is only revealed in the recap.

## Phase B — Commit sequence (one finding per commit)

| # | Commit | Finding fixed / notes |
|---|--------|----------------------|
| 1 | `docs: sprint-13 audit report — findings P1..P4 with evidence` | the map for the whole PR |
| 2 | `perf(db): index worker name search (P1) — trigram index + EXPLAIN before/after` | **harvests S3 flaw**; query-plan screenshots in commit body: 480ms → 4ms on 1k workers |
| 3 | `perf(api): fix N+1 on approval inbox (P1)` | found via query logging; include-based single query; before/after query counts |
| 4 | `perf(api): fix N+1 on payroll review entries (P1)` | same class, second instance — commit body: "grep for the pattern once you've seen it" |
| 5 | `perf(db): composite index on Event (orgId, createdAt) for feed (P2)` | |
| 6 | `perf(db): connection pool sizing + statement timeouts + slow-query log (P2)` | |
| 7 | `security(api): security headers — helmet, CSP for web (P1)` | CSP rollout in report-only first, commit body explains |
| 8 | `security(api): rate-limit budgets per user per endpoint class (P2)` | extends S2 auth-only limits |
| 9 | `security(api): contract template escaping review + output encoding tests (P2)` | **harvests S4 flaw**; adds an injection-attempt test fixture |
| 10 | `security(ci): gitleaks + pnpm audit gates; renovate config (P2)` | zero high/critical as a required check from now on |
| 11 | `security(api): session hardening — rotation on privilege change, absolute lifetime (P3)` | |
| 12 | `security(docs): SECURITY.md + threat model for the payroll flow (P3)` | STRIDE-lite walkthrough — the teaching centerpiece of the security track |
| 13 | `perf(web): route-level code splitting + bundle analysis (P2)` | before/after bundle report in commit body |
| 14 | `perf(web): re-render audit fixes — memo boundaries on table rows, context split (P3)` | React profiler screenshots |
| 15 | `perf(web): image optimization + font loading (P4)` | Lighthouse ≥90 on dashboard/workers/reports |
| 16 | `test(load): k6 scripts for top-5 endpoints + baseline report committed` | `docs/audits/k6-baseline.md`; p95 targets recorded |
| 17 | `perf(api): fix top-2 k6 bottlenecks` | whatever the baseline reveals — scripted candidates: dashboard cold path, workers list count query |
| 18 | `docs: SLO definitions for api — availability + p95 latency (feeds S15 alerts)` | |
| 19 | `docs: curriculum note sprint 13` | includes "how to run this audit yourself" checklist |

## Phase C — Draft PR

"How to review": **audit report first, always** — then each commit against its finding number. The PR body table maps finding → commit → before/after metric.
This teaches the shape of remediation work: *evidence, ranked plan, one fix per change, proof.*

## Phase D — Teaching comments (~16)

Key placements:
- audit doc — 📘 how seniors structure a sweep: measure everything first, rank by user impact × exploitability, only then code
- trigram index — 📘 why btree can't help `ILIKE '%smith%'`; pg_trgm; the cost side (write amplification)
- N+1 pair (commits 3–4) — 🔍 review-lens: N+1s hide behind ORMs; query-log discipline; ⚠️ "fixed one, grep for its siblings"
- CSP report-only — 📘 progressive security rollout; breaking your own app with a header is a classic
- threat model doc — 📘 STRIDE on one flow beats a generic checklist; assets → actors → attack surfaces → mitigations table
- session rotation — ⚠️ privilege escalation with a stale session; why rotation on role change
- k6 baseline — 📘 a number without load context is a lie; open-loop vs closed-loop briefly
- memo boundaries — ⚠️ memo *where the profiler says*, not everywhere; the measurement-first rule applies to React too
- SLO doc — 🔗 S15 alerts fire on *these* numbers; SLOs before monitoring, not after

## Phase E — Planted debate

**Thread: "Fix everything found, or ship P1/P2 and file P3/P4?"**
- Fix all: the audit is fresh, context is loaded.
- Ship-and-file: perfect is the enemy; P3/P4 as issues keeps the PR reviewable.
- **Resolution:** P1–P2 fixed here (plus cheap P3s), the rest filed with the evidence attached. Lesson: *remediation is triage; an issue with reproduction evidence is a fine outcome.*

## Phase F/G — Finalize

- Squash: `fix(sprint-13): performance & security hardening — audit-driven (closes #…)`
- **Recap reveals the flaw ledger publicly**: which findings were planted teaching devices (S3 index, S4 escaping, and the harvested-earlier S5/S6/S8 entries), which were genuinely emergent. This is the curriculum's trust moment — the recap explains why planted flaws teach discovery better than pristine code.
- Deferred issues: remaining P3/P4 findings, each with evidence.

**Recap "one big idea":** measure → rank → fix one thing per change → prove it — hardening is a methodology, not a vibe.
