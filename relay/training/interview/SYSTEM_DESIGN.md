# System design: take Relay to 50× / multi-region / enterprise

**Prompt (the interviewer reads this):** "Relay runs 40 runs/s today on one Postgres, one Redis, and a handful of Node workers (you know the code). An enterprise deal requires 50× the
throughput, EU data residency, 99.95% availability for trigger acceptance, runs lasting up to 30 days (approvals, delays), and an audit trail of every side effect for 13 months. Design it."

Expected structure (≈45 min): requirements and numbers → the core data model (Run/StepRun/Timer/Signal/lease) → execution (leases, keys, timers) → scaling (S3) → regions → ops.

## Pressure points (the interviewer pushes on each)
1. **Trigger acceptance at 99.95%:** "Postgres primary is failing over for 40 s. What happens to incoming webhooks?" (Look for: an accept-and-buffer tier (a durable log/queue) with
   dedupe on the vendor event id, and 202 semantics. Trigger acceptance is decoupled from run creation.)
2. **Exactly-once claims:** "The sales VP wants 'every email exactly once'. Promise it?" (Effect-once only where the vendor honours keys. ChatBox-like vendors are at-least-once, labelled in the product.)
3. **EU residency:** "An EU org's run calls a US-only vendor." (Data is pinned per org to a region: Run/StepRun/RunEvent in the EU cell. Vendor calls go where the vendor is, and payloads stay minimal.
   Cells, not a global DB. Keys and leases are per cell.)
4. **30-day runs across deploys:** "You deploy 60 times during one run's life." (Pinned versions, a determinism contract, patch markers, workers never hold waiting runs, timers in the DB.)
5. **Hot org:** "One tenant's fan-out of 200k items at 09:00." (Per-org caps, a bulk lane, continue-as-new children, per-vendor-account buckets.)
6. **History at 13 months:** "Auditors want every side effect." (A side-effect ledger = StepRun + the key + the vendor response id. Keep that for 13 months in cheap storage; events are transitions only, partitioned + archived.)
7. **Build vs buy:** "Why not Temporal Cloud?" (Answer with the trade-offs from `navigation/TRADEOFFS.md` #5. The strong answer names the migration for in-flight runs.)
8. **Failure drill:** "Redis cluster lost entirely at 14:00. Walk me through 14:00 to 14:30." (Postgres truth → sweepers re-enqueue pending/waiting-overdue/lease-expired runs. No duplicate keyed effects.
   ChatBox may double. Rate-limit buckets fail closed.)

Scoring: numbers stated and used · truth vs hint separated · every guarantee has a named enforcer · failure modes answered with mechanisms · honest limits.
