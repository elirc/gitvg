# Flaw Ledger (author-private until Sprint 13 recap)

Every deliberately planted imperfection, so none are forgotten. Revealed publicly in the Sprint 13 recap.

| # | Planted in | What | Where | Harvested in | Status |
|---|-----------|------|-------|--------------|--------|
| 1 | S03 c1 | No index on worker name search | `packages/db` Worker schema | S13 c2 (trigram index + EXPLAIN evidence) | planned |
| 2 | S04 c13 | Contract template escaping unreviewed beyond handlebars defaults | contract generation service | S13 c9 (escaping review + injection tests) | planned |
| 3 | S05 c1 | Dashboard aggregates uncached, recomputed every load | dashboard endpoint | S12 c8 (cache layer) + S13 evidence | planned |
| 4 | S06 c6 | Accrual job on single-process node-cron — missed runs if down at tick | accrual scheduler | S10 c1 (BullMQ repeatable + catch-up) | planned |
| 5 | S08 c9 | In-process event bus — events lost on crash | event bus module | S11 c2–c3 (typed registry + persisted Event table); durability re-proven in S15 drill | planned |

**In-PR arcs (not ledger entries — planted and fixed inside the same PR by design):**
S01 red CI → fix · S02 IDOR → regression test · S06 approval race → transactional precondition · S07 missing idempotency → unique constraint · S09 naive invoice numbering → counter row.

**Rules:** never fix a ledger flaw silently; the harvesting commit must quote its ledger row; update Status (`planned → harvested`) in the same commit.
