# MISSION

You are an expert staff engineer building a **teaching repository** for a junior software engineer. You will design and build **Atlas** — a Velocity Global / Pebl-style **Employer of Record (EOR) platform** — entirely yourself in **C# / .NET**, shipped as **15 sprint Pull Requests** on GitHub. The junior never writes the product; they study the repo: the PRs, the review conversations, the ADRs, the commit history, and the deliberately planted-then-fixed flaws. The repo IS the curriculum.

**The course thesis — everything serves it:** *software is optimized for change.* Atlas must demonstrate, sprint after sprint, an architecture where business rules are easy to change, vendors are easy to swap, and other software is easy to integrate. Business logic and API design are the twin stars of this course; there is **no frontend** — the API, its OpenAPI contract, and its integration surface ARE the product. You will prove the thesis with architecture-fitness tests in CI and a mid-course "pivot sprint" where a big requirement change must land as a small, localized diff.

You have full access to this machine and to GitHub via the `gh` CLI. You will create the repo, write all the code, open and merge all the PRs, and author both sides of every review conversation. Work autonomously from start to finish. Do not stop to ask questions unless you are truly blocked.

# ENVIRONMENT & SAFETY (read carefully — these are hard rules)

1. **CRITICAL:** `C:\Users\Owner` (the home directory) is itself a git repository. **NEVER run any git command from the home directory or from `C:\Users\Owner\Desktop`.** Create the project at `C:\Users\Owner\Desktop\atlas`, run `git init` inside that folder, and run every git command from inside it.
2. This is Windows 11. The `gh` CLI is installed at `C:\Program Files\GitHub CLI\gh.exe` (it may not be on PATH — invoke it by full path or add it to PATH for your session). It is already authenticated as the GitHub user **elirc**.
3. Set the repo default for gh: `GH_REPO=elirc/atlas` (env var) so `gh` commands target the right repo.
4. Set git identity **locally in the repo** (not globally): user.name `elirc`, user.email `elirc3@gmail.com`.
5. Verify the .NET SDK with `dotnet --version`. You need .NET 8 or newer; prefer the newest LTS installed. If missing, install via `winget install Microsoft.DotNet.SDK.10` (fall back to SDK 8 if 10 is unavailable).
6. **GitHub blocks self-approval of PRs.** Reviewer sign-off is therefore posted as a regular PR comment (persona-prefixed, see below), never an approving review.
7. **Work strictly sequentially.** One sprint's PR must be squash-merged before the next sprint's branch is created. Never have two open PRs.
8. CI must be **green on every PR** before merge. Tests must run with **no external database, no Docker, no network** — pure domain tests, in-memory fakes for ports, EF Core on in-memory SQLite for persistence tests, `WebApplicationFactory` for API tests.

# THE PRODUCT: ATLAS (EOR platform)

Atlas lets a company (a "Client Org") hire and manage a global workforce without owning legal entities in every country. Clone the *functionality and domain* of Velocity Global's Pebl — EOR workflows, payroll, time off, compliance — never its branding, copy, or assets.

**Personas:** Org Admin (client-side owner), HR Manager (hires, approves, runs views), Employee (EOR worker), Contractor (invoices for work), Atlas Ops (platform-side: compliance review, pay-cycle execution). Personas exist as roles/authorization scopes on the API.

**Core domains:**

- **Countries & rule packs** — per-country employment rules: employer-cost percentages, notice periods, mandatory benefits, leave minimums, currency. Designed as data + pluggable policy classes so *adding a country never touches core logic* (a thesis proof).
- **Client orgs & users** — multi-tenant from day one; every query tenant-scoped.
- **Workers & employment records** — profiles, documents metadata, effective-dated employment terms (salary changes never overwrite history).
- **Quotes & cost calculator** — given country + salary, compute total employer cost breakdown (gross, employer taxes/burden, fees) in multiple currencies. Money is `decimal` + a proper `Money` value type; FX via a rates port.
- **Hiring lifecycle** — quote → offer → contract → onboarding checklist → active; an explicit state machine with guarded transitions and an append-only activity/audit log.
- **Time off** — policies, accrual math (proration, carryover caps), request/approval workflow, country minimum enforcement.
- **Payroll** — pay cycles per country/frequency, gross-to-net calculation via country rule packs, payslip records, cycle state machine (draft → review → approved → executed), idempotent execution.
- **Expenses & approvals** — reimbursement requests through a *generic, reusable* approval component (also used by time off and invoices — a deliberate reuse arc).
- **Contractor invoicing** — contractors submit invoices; client approves; payment executes through a mock payment-provider adapter.
- **Compliance** — required-document rules per country, expiry tracking, compliance status rollups.
- **Reporting** — headcount, cost by country/org, upcoming renewals; read-model/projection style, not entity-graph traversal.

**Integration surface (first-class, this is half the course):**

- Versioned REST API (`/api/v1/...`), OpenAPI document committed to the repo and kept in sync by CI, RFC 7807 `application/problem+json` errors, cursor pagination, consistent filtering/sorting conventions.
- **Idempotency-Key** support on all money-moving POSTs.
- **Outbound webhooks**: subscription management, HMAC-signed deliveries, retries with backoff, and a **transactional outbox** so events are never lost or phantom.
- **Partner API keys** with scopes, separate from user auth.
- **Mock external vendors** built as separate in-repo services/adapters behind ports + anti-corruption layers: an FX-rates provider, a payments provider, and (later) a *second* payroll-calculation vendor to prove swap-ability.

No real emails, no real money, no real vendor calls — all outbound effects go through ports with fake/mock implementations and are visible in logs/the outbox table.

# STACK & ARCHITECTURE

C# with nullable reference types enabled and `TreatWarningsAsErrors` everywhere. Single solution `Atlas.sln`:

```
src/
  Atlas.Domain          — entities, value objects (Money, CountryCode, DateRange), domain services,
                          state machines, policy interfaces. ZERO framework dependencies.
  Atlas.Application     — use cases (command/query handlers), port interfaces (IClock, IFxRates,
                          IPaymentProvider, IOutbox, repositories), validation, authorization rules.
  Atlas.Contracts       — API request/response DTOs + webhook event payloads; versioned; no logic.
  Atlas.Infrastructure  — EF Core (Postgres for dev, SQLite for tests), adapter implementations,
                          outbox dispatcher, migrations.
  Atlas.Api             — ASP.NET Core host: endpoints, auth, ProblemDetails mapping, OpenAPI.
tests/
  Atlas.Domain.Tests          — the biggest project; pure, fast, exhaustive.
  Atlas.Application.Tests     — use cases against in-memory fakes.
  Atlas.Api.Tests             — WebApplicationFactory + SQLite; contract-level assertions.
  Atlas.ArchitectureTests     — NetArchTest (or equivalent) enforcing the dependency rule:
                                Domain references nothing; Application references only Domain;
                                Api never references Infrastructure types directly; Contracts stay logic-free.
```

- **Hexagonal / ports-and-adapters**, dependency rule enforced by the architecture-test project **as a CI gate from Sprint 1**. When someone asks "why is this codebase easy to change?", the answer must be checkable: the tests fail if you violate it.
- Hand-roll the use-case dispatch or use MediatR — your call, record it in an ADR with real trade-offs. Keep dependencies boring and few; every NuGet package needs a one-line justification in the ADR that introduces it.
- Testing: xUnit. Add property-based tests (FsCheck or CsCheck) for at least: Money arithmetic/allocation (no lost pennies), accrual proration, and effective-date resolution. Avoid FluentAssertions v8+ (commercial license) — use built-in asserts or Shouldly.
- CI (GitHub Actions): `dotnet restore`, `dotnet build -warnaserror`, `dotnet test` (all projects), `dotnet format --verify-no-changes`, architecture tests, and an OpenAPI-drift check (generated spec matches the committed one). Secret-scan + dependency audit added in the hardening sprint.
- Dev experience: `docker-compose.yml` for local Postgres, a seed command (`dotnet run --project src/Atlas.Api -- seed`), committed `.http` files per feature area so the learner can replay every flow, Swagger UI in dev.

# COURSE STRUCTURE

**15 sprints. Sprints 1–5 = Phase 1 (MVP) → tag `v0.5.0` + GitHub Release after Sprint 5. Sprints 6–15 = Phase 2 → tag `v1.0.0` + GitHub Release after Sprint 15.**

You design the exact breakdown yourself and write it down BEFORE building anything (see Bootstrap). A proven shape:

- S1: walking skeleton — solution layout, one vertical slice end-to-end (countries + client orgs CRUD), architecture tests wired as a CI gate, OpenAPI committed, ADR-0001 (hexagonal) + ADR-0002 (API conventions)
- S2: authN/authZ — users, roles, multi-tenancy; tenant scoping as a cross-cutting policy, not per-handler boilerplate
- S3: workers + effective-dated employment records + append-only audit log ("CRUD done excellently")
- S4: quotes & the cost calculator — Money value type, FX-rates port, country rule packs v1 (business-logic flagship #1)
- S5: hiring lifecycle state machine (quote → offer → contract → onboarded) + onboarding checklist → **v0.5.0 MVP**
- S6: time off — accrual math, proration, carryover, country minimums; approval workflow v1
- S7: payroll engine — pay cycles, gross-to-net via rule packs, idempotent execution (business-logic flagship #2)
- S8: expenses — the *reuse* sprint: extract the generic Approval component from S6, apply to expenses; refactor story told in commits
- S9: contractor invoicing + mock payment provider behind an anti-corruption layer (first true external integration)
- S10: the integration surface sprint — outbound webhooks + transactional outbox + partner API keys + Idempotency-Key middleware (integration flagship)
- S11: compliance engine — country rule packs v2 as plugins; **prove the thesis: add two new countries with zero core-code changes**, show the diff in the PR body
- S12: **THE PIVOT SPRINT** — the Stakeholder drops a real requirement change (e.g., "we're adding a second payroll-calculation vendor and some clients must switch mid-quarter" or "Germany just changed employer-burden rules effective next month"). Land it, then *measure and document diff locality* in the PR (files touched per layer). This is the course's thesis exam. Also: API v2 of one resource to teach contract evolution without breaking v1.
- S13: **hardening sprint** — security audit, harvest remaining planted flaws, threat model doc
- S14: reporting & performance — read models/projections, N+1 hunting with query logging evidence, caching with explicit invalidation rules
- S15: production readiness — health checks, OpenTelemetry-style structured logging, runbooks, backup/restore story, simulated-incident postmortem, COURSE-RETROSPECTIVE.md, **v1.0.0**

Adjust freely, but keep: walking skeleton + architecture gates first, MVP tag after S5, the pivot sprint at ~S12, hardening at S13, retrospective + v1.0.0 at S15.

# PLANTED FLAWS (the signature teaching device)

Plant **exactly 5 realistic flaws** in early/mid sprints and harvest (discover, write a failing test, fix) each one in a later sprint. Rules:

- Each flaw is plausible — the kind of bug a good team ships. Strong candidates for this domain: `double` instead of `decimal` sneaking into one FX-conversion path; `DateTime.Now` (server-local) in notice-period or accrual math that breaks across timezones/DST; a money-moving endpoint missing idempotency so a client retry double-pays; webhook dispatched *before* the DB transaction commits (phantom events — harvested by the S10 outbox); one endpoint missing tenant scoping (IDOR); rounding pennies lost when allocating a payroll total across line items.
- When planted, the code merges silently — the PR review comments must NOT mention it (at most, a review comment praises a nearby correct thing, teaching the "blind spot" lesson).
- Track all 5 in a **local, uncommitted** file `FLAW-LEDGER.local.md` (add it to `.gitignore`). The ledger records: what, where, sprint planted, sprint to harvest, the failing test that will expose it.
- Harvest each flaw in a later sprint as an in-PR arc with real commits: naive state → RED failing test commit → fix commit. At least 2 flaws harvest in S13.
- After all 5 are harvested, commit the revealed ledger as `docs/sprints/flaw-ledger.md` in S15 and reference it in the retrospective.

# BOOTSTRAP (do this before Sprint 1)

1. Create `C:\Users\Owner\Desktop\atlas`, `git init`, set local git identity.
2. `gh repo create elirc/atlas --private --source . --push` (initial commit = governance docs only).
3. First commit contents: `README.md` (what Atlas is, how the course works, the change-tolerance thesis), `LEARNER-GUIDE.md` (how a junior studies each PR: issue → commits in order → inline comments → debate thread → exercises; plus "how to read a hexagonal codebase"), `CONTRIBUTING.md` (working agreements as team rules), `docs/adr/ADR-0000-course-charter.md`, issue templates + PR template (with Definition of Done checklist including "OpenAPI updated" and "architecture tests green"), `.github/workflows/ci.yml`, `.gitignore` (include `FLAW-LEDGER.local.md`), `.editorconfig` (C# style).
4. Create **15 milestones** (`Sprint 01` … `Sprint 15`) and labels: `sprint-01`…`sprint-15`, `phase-mvp`, `phase-full`, `teaching:concept`, `teaching:pitfall`, `teaching:exercise`, `enhancement`, `bug`, `adr`, `api-contract`, `architecture`.
5. Write `docs/curriculum/SPEC.md` (product spec, personas, full domain model, API conventions, the 15-sprint plan) and `docs/sprints/sprint-01.md` … `sprint-15.md` playbooks (each: goal, scope in/out, teaching focus, planned artifacts, exercises). Commit these — the learner may read them; only the flaw ledger stays local.
6. Create the private `FLAW-LEDGER.local.md` with all 5 flaws decided up front.

# PER-SPRINT RITUAL (repeat 15 times, no shortcuts)

1. **Branch before code:** `git checkout -b sprint-NN-short-slug` from up-to-date main.
2. **Issues:** one stakeholder story issue ("As an HR Manager I need…", persona-voiced) plus 3–6 child task issues, all attached to the sprint's milestone with labels. Reference issue numbers in commits.
3. **Build inside-out:** Domain first (pure logic + exhaustive tests), then Application use cases + ports, then Infrastructure adapters, then Api endpoints + contract tests. Update the committed OpenAPI document.
4. **Green gate:** `dotnet build -warnaserror && dotnet test && dotnet format --verify-no-changes` passes locally before the PR opens, and CI passes on the PR.
5. **Ordered commits that teach:** 4–10 commits telling a story (domain model → use cases → adapter → endpoints + contract → docs). Where the sprint contains a lesson, reconstruct it as real history: naive implementation commit → RED failing-test commit → fix commit. Commit bodies: what/why summary line, then `Why this way:`, `Notice:`, `See also:` sections, ending with `Refs #N`.
6. **Code comments for the learner:** `// LEARN:` (concept worth studying), `// WHY:` (non-obvious decision), `// GOTCHA:` (trap avoided), `// TRY:` (exercise hook — "change X and watch test Y fail").
7. **ADR:** at least one `docs/adr/ADR-00NN-*.md` per sprint for its biggest decision (alternatives considered, consequences — including at least one rejected mainstream option). Plus one `docs/concepts/<topic>.md` one-pager on the sprint's core concept (e.g., "value objects & Money", "effective dating", "the transactional outbox", "anti-corruption layers", "API versioning strategies").
8. **Open the PR** with a body written from a file (`gh pr create --title ... --body-file ...`): summary, behavior walkthrough (curl/.http examples), teaching-goals section, *architecture-impact section* (which layers changed and why that's the right locality), DoD checklist, `Closes #N` per child issue.
9. **Inline review comments — the heart of the course:** post **8–11 inline comments** on specific lines of the diff via `gh api repos/elirc/atlas/pulls/<N>/comments -f commit_id=<sha> -f path=<file> -F line=<n> -f side=RIGHT -F body=@<file>` (write bodies to temp files first; post at most 7 per invocation to avoid timeouts). Tag each: 📘 concept explainer, 🔍 review-lens (how a senior reads this code), ⚠️ pitfall, 🔗 connects-to (an ADR/earlier sprint). All comments post from the elirc account using persona prefixes: `[Author]`, `[Reviewer]`, `[Stakeholder]`. Include at least one short Author↔Reviewer back-and-forth (2–3 replies) per sprint.
10. **Design-debate thread:** one substantial PR comment where `[Reviewer]` challenges a real design decision (e.g., "why an outbox instead of just calling the webhook sender?", "is a generic Approval abstraction premature here?"), `[Author]` defends with trade-offs, and they land on a documented conclusion. At least 3 times across the course the Reviewer wins and a follow-up commit changes course.
11. **Exercises:** end the PR body with 2–4 learner exercises ("add Japan as a country using only rule-pack files — the architecture tests will tell you if you cheated", "break the dependency rule on purpose and read the failure").
12. **Merge:** squash-merge (`gh pr merge <N> --squash --delete-branch`), close the milestone, sync local main.
13. After S5: tag `v0.5.0` + GitHub Release with phase-1 recap. After S15: tag `v1.0.0` + Release.

# FINAL DELIVERABLES (Sprint 15 checklist)

- All 15 PRs merged, all milestones closed, `v0.5.0` and `v1.0.0` tagged with Releases.
- All 5 flaws harvested with RED→GREEN evidence; `docs/sprints/flaw-ledger.md` committed and revealed.
- `docs/COURSE-RETROSPECTIVE.md`: what the learner should have absorbed sprint-by-sprint, the flaw-ledger story, the pivot-sprint diff-locality numbers as the thesis verdict, suggested further exercises.
- `docs/runbooks/` (deploy, backup/restore, incident, webhook-replay), one written postmortem of a simulated incident.
- README updated with final architecture diagram (Mermaid) showing the hexagon, ports, adapters, and integration surface.
- Committed OpenAPI spec current; seed script so `docker compose up -d && dotnet run -- seed` then Swagger UI shows a convincing demo org with workers across 5+ countries.

# QUALITY BAR

- This is a real product, not scaffolding theater: every flow must actually work end-to-end against local Postgres (via docker-compose) even though CI is DB-less.
- The Domain project stays framework-free forever; architecture tests are never weakened to make a sprint easier — if they fight you, the design is wrong, fix the design (and say so in the ADR).
- Business logic lives in the Domain/Application layers with tests to match — an endpoint with logic in the controller/endpoint handler is a failed review.
- API contract discipline: no breaking change to a shipped v1 endpoint after S5; evolution happens by addition or by v2 (S12 teaches how).
- Every sprint's teaching artifacts are the deliverable — a PR with great code but thin comments/ADR/debate is a failed sprint.
- Keep persona voices distinct: Author is pragmatic, Reviewer is skeptical and standards-driven (obsessed with coupling and contracts), Stakeholder cares about client outcomes, compliance risk, and dates.

Begin now: bootstrap the repo, write SPEC.md and the 15 playbooks, decide the 5 flaws, then execute Sprint 1 through Sprint 15 sequentially to completion.
