# S1 — Put Atlas on Azure Container Apps + Azure SQL, with a rollback you'd bet payroll on (senior)

## Situation
Atlas today is "a single ASP.NET Core process plus a Postgres database" (`docs/runbooks/deploy.md`). Deploy means
running `dotnet run -- migrate` from a laptop. There's no Dockerfile, no image, no IaC and no deploy job
(`.github/workflows/ci.yml` builds and tests only). Leadership has signed an enterprise deal whose customer
mandates **Azure, SQL Server-family database, EU region, and a tested rollback**. The platform team offers
**Azure Container Apps** (ACA) and **Azure SQL Database**.

## Operating constraints
- **Payroll cut-off days are sacred.** No deploy may make prepare or execute unavailable for > 60 s, and a bad
  release must be reversible in < 5 min by one on-call engineer.
- Atlas's code today supports **Postgres and SQLite only** (`DependencyInjection.cs`: `"postgres" | "sqlite"`,
  default `sqlite`). Migrations were generated for Npgsql (`DesignTimeDbContextFactory.cs`). `StartupTasks`
  migrates only if `IsNpgsql()`, otherwise `EnsureCreated`.
- In-process pieces that assume one instance: `OutboxDrainService` (hosted in every API replica),
  `InMemoryLoginThrottle` (singleton counters), `IMemoryCache` reference cache.
- Secrets: today the connection string sits in `appsettings.Development.json`. In Azure there must be **no
  secret in config or image**.
- Budget: the smallest sensible footprint. Justify every extra resource.

## Deliverable: a design doc (≤ 4 pages) + a PR plan
Cover each of these, with Atlas-specific file paths for every code change:

1. **Database move.** Add a `sqlserver` provider and decide: one migration set per provider (two
   `MigrationsAssembly`s) or a fresh Azure SQL migration baseline? How do `numeric(14,2)` → `decimal(14,2)`,
   `uuid` → `uniqueidentifier` (and its **sort order**, which affects `TimelineCursor` keyset paging),
   `character(3)` and `DateTimeOffset` translate? Which queries change plan or behaviour (the case-sensitive
   `Label`/`label` of INC-004, collation for email uniqueness in `AccessConfigurations.cs`)? How is the data
   moved: a one-off copy with a read-only freeze, or dual-write? Estimate the freeze window for 1.3M payslips +
   11M lines.
2. **Fail-closed configuration.** Remove the `sqlite` default outside Development. `StartupSelfCheck` must prove
   it's on the *expected* provider and that migrations are applied (`GetPendingMigrationsAsync`), not only
   `CanConnect`. Explain what happens today if one env var is missing in ACA (review finding 3).
3. **Identity and secrets.** Managed identity to Azure SQL (`Authentication=Active Directory Default`), Key Vault
   references for the webhook-signing and session secrets (`docs/runbooks/rotate-secrets.md`), and no connection
   string containing a password.
4. **Topology.** Is the API one ACA app with N replicas, and is the outbox dispatcher a **separate** ACA app or
   job with exactly one replica, or leased rows (`UPDLOCK, READPAST` / claim column)? Show what goes wrong
   with duplicates if you keep it in-process with 3 replicas (review finding 11). Handle login throttling
   across replicas.
5. **Migrations in the pipeline.** Migration as an ACA **Job** run before the revision swap. Every migration is
   classified *additive*, *contract* or *breaking* (INC-004's lesson), and the pipeline refuses a contract
   migration in the same release as the code that stops using the column. Online index builds on Azure SQL
   (`ONLINE = ON`, resumable).
6. **Release and rollback.** Multiple-revision mode, 10% → 100% with gates on **both** revisions' 5xx (per route,
   so M4 comes first) and on the outbox lag from `/health/ready`. Rollback = traffic shift for additive releases,
   roll-forward for anything else. Database recovery: Azure SQL point-in-time restore RPO/RTO, and when you'd
   actually use it (almost never during business hours, because it loses writes).
7. **Probes.** Map `/health/live` → ACA liveness and `/health/ready` → readiness. Readiness runs three outbox
   queries per probe (`AtlasReadinessProbe`), so pick intervals and say what that costs at 3 replicas.
8. **Observability.** Where logs and metrics go (Log Analytics caps and severity lanes, see INC-005). The first
   three alerts you'd create and their thresholds.
9. **The drill.** A game-day script: deploy a deliberately bad revision on a Tuesday in staging, time the
   rollback, and record it in `docs/postmortems/` the way the outbox-stall drill was recorded.

## Explain before touching
- Draw the request path (Front Door? ACA ingress → revision → Azure SQL) and the event path
  (API → `outbox_messages` → dispatcher → partner webhook). Mark each place a secret, a timeout or a retry lives.
- List everything in the repo that will silently behave differently on SQL Server. Find at least five with
  file paths.
- What's your rollback if the **database move itself** goes wrong 2 hours after cut-over, when both new
  payslips and webhook deliveries exist only in Azure SQL?

Sealed rubric + reference design: `training/_answers/S1.md`
