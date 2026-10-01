# System design — rubric and reference points

| Dimension | Weak | Strong |
|---|---|---|
| Numbers | none | 250k × 9 lines ≈ 2.25M lines per org per month. Fleet ≈ 2,000 orgs × ~2k avg ≈ 4M payslips/month → ~36M lines/month → `payslip_lines` passes 1B rows in ~2.5 years. Peak: prepare bursts on the 20th–25th, review polling (INC-003/005 scale lessons), 2nd-of-month report burst (M1). |
| Keep | "rewrite" | Keep the hexagon, `Money`, rule-pack plugins, the pinned vendor, the outbox table as source of truth, the natural keys, RFC 7807, the versioning policy. They survive scale. |
| Change first | random | (1) Fail-closed config + real deploy pipeline (S1). (2) Durable chunked prepare (S2). (3) Dispatcher topology + per-endpoint webhook isolation. (4) Contract goldens (M3). (5) Metrics off logs (M4/INC-005). Ordered by risk to payroll day. |
| Residency | one global DB | Regional stamps, a global org directory (tiny, replicated), no cross-region joins, per-region log workspaces, and SIEM export filtered or per-region. Ops users authenticate globally and are routed to a stamp. |
| Data | "add an index" | Partition payslips/lines by `PeriodStart` (monthly range): old partitions become read-only, archival is a detach, and the report query prunes partitions. The largest tenant can get a dedicated stamp (the noisy-neighbour answer to the 12% question). |
| Migrations across stamps | not considered | Ring deploy (canary stamp → EU → US). Additive-only migrations with the linter from INC-004. Each stamp records its applied migrations. A half-failed fleet is *expected*, so code must run against N and N-1 schemas. |
| Webhooks | "retry" | Per-subscription delivery queues with concurrency limits, circuit breakers and backoff. Tenant isolation means one slow endpoint only delays itself. Replay by delivery id. |
| Microservices | yes/no by fashion | Not yet. The hexagon already gives module seams. Split only where scaling or ownership differs: the payroll calculation workers (S2) are the first candidate process, with the same codebase and a different host role. |

Red flags: a cache as the answer to INC-001-type problems, "eventual consistency" hand-waving about money, ignoring
the pinned-vendor and immutability invariants, forgetting logs and SIEM as data copies for residency.
