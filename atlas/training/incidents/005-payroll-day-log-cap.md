# INC-005 — We went blind on payroll day (and legal wants to talk to us)

**Branch:** `training/incidents/005-payroll-day-log-cap` (base: `main` @ 4df694c)
**Severity (as paged):** SEV2 operational + a data-protection review · **Your role:** on-call + incident commander

## What on-call saw

Atlas runs on Azure Container Apps. Console logs go to a Log Analytics workspace with a **10 GB/day ingestion
cap**, 90-day retention and a continuous export to the security team's SIEM. Release 1.4 went out on Wednesday.
Thursday is the monthly payroll-review day.

```
[Azure Monitor] Workspace atlas-prod-logs: daily data cap reached (10.00 GB) at 09:12 UTC. Data collection
                 stopped until 00:00 UTC.
```

Log Analytics usage, GB per day, `ContainerAppConsoleLogs_CL`:

| Mon | Tue | Wed (1.4 deployed 15:10) | Thu (payroll review) |
|---|---|---|---|
| 1.7 | 1.9 | 4.6 | 10.0 by 09:12 (projected 38) |

Top messages by bytes, Wed 15:10 → Thu 09:12 (message template, share of bytes):

```
Payroll run {RunId} served: {RunDetail}             91.8 %
Payroll run {RunId} prepared in {ElapsedMs} ms: …    4.9 %
metric {Metric}={Value}{Unit} {@Tags}                1.6 %
(everything else)                                    1.7 %
```

At 10:40 a partner reported that `payroll.run.executed` webhooks were late. The on-call engineer went to check
`Outbox delivery failed …` warnings and found **no logs at all after 09:12**. Readiness showed
`outbox-dispatcher: degraded` (see `docs/runbooks/outbox-dispatcher-lag.md`). The dispatcher recovered by itself
at 11:05, and the cause of the lag is still unknown because nothing was logged during the window.

At 13:30 a support engineer posted in #support: "why can I see Kestrel's employees' net pay in the log search?"
Security confirmed that the same lines are in the SIEM export.

The HR portal's run-review screen polls `GET /api/v1/payroll/runs/{id}` every 10 s while a reviewer has it open.
Kestrel Logistics (9,800 workers) had 6 reviewers on it Thursday morning.

## What changed in 1.4

One PR: `feat(obs): payroll-run observability (prepare duration, payslip count, support log line)`. It's
motivated by ADR-0018's "what would page us?" and by a support request: "when a customer says 'the run showed X',
we can't check what we served". CI is green. The diff touches `src/Atlas.Api/Endpoints/PayrollEndpoints.cs` only.

```
git -C C:\Users\Owner\Desktop\gitvg\atlas diff main...training/incidents/005-payroll-day-log-cap
```

## Your job

1. Separate the PR into what's **good observability** and what caused the incident. Be precise: this isn't
   "logging is bad".
2. Size it: roughly how many bytes does one "served" line carry for Kestrel, and how many lines per hour
   did Thursday morning produce? Show that your arithmetic explains 10 GB by 09:12.
3. List every harm, not only the cap. At least three distinct harms belong in the postmortem.
4. Write the fix PR and a test or guard that keeps payroll amounts out of logs from now on.
5. Explain the second-order failure: why did the unrelated outbox lag become *undiagnosable*, and what
   should the logging architecture have done so that a noisy logger can't blind you?

Sealed answer: `training/_answers/INC-005.md`
