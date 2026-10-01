# Capacity, bottlenecks, and growth decisions

All numbers here are **hypothetical exercise inputs**, not observed traffic, a benchmark, a production capacity claim, or a vendor quote. Units and boundaries are part of the calculation. The [machine-readable worksheet](capacity.json) is checked by the shared offline calculator.

| Question | Assumptions | Calculation | Worked result |
|---|---|---|---|
| Public catalog read exercise | active=10000, readsPerMinute=6 | active × readsPerMinute / 60 | 1000 requests/s |
| Warm-cache origin load at 95 percent hits | readsPerSecond=1000, hitRate=0.95 | readsPerSecond × (1 − hitRate) | 50 requests/s |
| Cold-cache origin load | readsPerSecond=1000, hitRate=0 | readsPerSecond × (1 − hitRate) | 1000 requests/s |

## What these results imply—and what they do not

The cold-cache case is20 times the warm miss load in this arithmetic. It does not predict actual database capacity. Use a bounded origin concurrency policy, a measured query plan, and a recovery exercise before promising an availability target. Separate aggregate hit rate from a single hot product or store.

**Public catalog read exercise:** Counts the stated active population at the stated rate; not daily active users automatically acting simultaneously.

**Warm-cache origin load at 95 percent hits:** Applies only to cache-eligible reads under a representative hit rate. Cold caches and private responses need separate cases.

**Cold-cache origin load:** Applies only to cache-eligible reads under a representative hit rate. Cold caches and private responses need separate cases.

## A second pass: remove the comfortable assumption

Choose the busiest tenant, world, route, event, or job represented by this design. Concentrate a substantial fraction of traffic there while leaving the aggregate rate unchanged. Explain whether the bottleneck becomes one row, one ordered stream, one subscription fanout, or a downstream quota. Aggregate averages can conceal that skew.

Now consider a cold cache, a worker restart, or a provider slowdown, whichever is relevant. Recalculate the request or drain rate using the same units. For a queue, if service capacity is equal to or below ongoing arrivals, an initial backlog has no positive drain rate under the model. Returning zero seconds would be a false result; the worksheet calculator uses null for that condition.

## Choose an intervention with a falsifiable trigger

Start with bounded queries, connection/concurrency budgets, and the actual dominant cost. Add caching only for eligible representations. Add workers only when downstream capacity and the ordering/ownership contract permit parallelism. Add a separate read projection or index only with an update, replay, and deletion story.

If proposing partitioning, name the partition key and the operations that cross it. If proposing replicas, identify reads allowed to be stale and the read-after-write behavior. If proposing admission control, explain the user outcome and fairness policy. These choices should preserve the invariant rather than merely move overloaded work out of view.

## Run the arithmetic checks

From the central system-design folder:

```powershell
node --test tools/check-capacity.mjs
```

The checks compare thirty hand-specified worksheet results and additional calculator boundary cases. They validate arithmetic and model preconditions only. They do not measure this application's performance. Keep load-test plans and actual measured evidence separate from these worked numbers.
