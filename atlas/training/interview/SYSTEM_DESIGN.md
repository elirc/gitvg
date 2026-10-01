# System design: take Atlas to 50× — multi-region, enterprise tenants

**Prompt (45 min, whiteboard):** "Atlas has 41 client orgs and 1.3M payslips. In 18 months it will have 2,000 orgs,
the largest with 250k workers in 30 countries, EU customers requiring EU-only data residency, US customers
requiring US residency, and partners pulling payroll data through the API and webhooks. Payroll day is the 25th for
most customers. Design it."

Start from the real system: `training/navigation/ARCHITECTURE.md`. You must say what you **keep**, what you
**change first**, and what you **defer**.

## Expected shape of a strong answer
1. **Workload math first.** Payslips per month, lines per month, the payroll-day peak (prepare, review polling,
   execute), webhook fan-out per execute, and report queries on the 2nd. Which table crosses 1B rows first?
2. **Tenancy and residency.** A regional *stamp* (API + DB + dispatcher per region) with a global control plane
   (org → region directory). Why not one global DB with row-level residency? Where does `ClientOrg` live? What
   about Atlas Ops users who work across regions?
3. **Data layer.** Partition `payslips`/`payslip_lines` (by period? by org?). Retention and archival of executed
   payroll (legal retention: often 6–10 years). Read replicas for reports vs the write path. Money exactness end to end.
4. **Payroll execution.** S2's chunked, durable prepare. Vendor rate limits per region. What's still synchronous?
5. **Integration surface.** Webhooks: the per-endpoint queue, isolation between tenants, replay (`docs/runbooks/webhook-replay.md`).
   API: versioning policy under 2,000 integrators (M3), rate limits per API key, pagination guarantees.
6. **Operability.** SLOs (prepare completes within X for Y workers; API p95), per-tenant dashboards, deploy
   strategy across stamps (ring deploys), and migrations across N regional DBs (INC-004 × N).
7. **Enterprise asks:** SSO/SCIM for memberships (today only `RegisterOrg` creates an OrgAdmin), audit export,
   customer-managed keys.

## Pressure points the interviewer will push
- "Your largest tenant is 12% of all payslips and lands on one shard. Now what?"
- "A regulator asks you to prove an EU payslip never left the EU, including logs and webhooks. Walk me through
  every copy." (INC-005's SIEM export is a copy.)
- "A migration must run on 6 regional databases. One fails halfway. What state is the fleet in, and what does the
  next deploy do?"
- "Partner webhooks to one endpoint are 20 s slow on payroll day. Show me how that doesn't delay anyone else."
- "Why not microservices per domain (payroll, leave, invoicing)? What would you gain and lose, *given the
  hexagon Atlas already has*?"
- "What's the first thing you'd build next sprint, and how do you know it's first?"

Rubric: `training/_answers/system-design.md`
