# Failure and recovery: Bazaar

This is a tabletop and integration-planning lab. It introduces no deliberate application defects and does not run infrastructure.

## Worked timeline

| Event or failure point | Authoritative/durable state | User or worker consequence |
|---|---|---|
| Loader L captures generation2 | Old catalog snapshot is in flight | No new cache value yet |
| Editor commits a change | Authoritative catalog advances | Invalidation intent must not be lost |
| Invalidation advances generation3 | Old entry is removed or superseded | Other readers use current policy |
| L finishes with token2 | Generation mismatch rejects fill | Old data cannot repopulate current generation |
| Cache backend fails | Origin remains authoritative | Bound fallback load or return explicit unavailability |

The invariant across the timeline is **A catalog response is shared only across equivalent authorized request representations, and invalidation cannot be undone by accepting a stale in-flight fill under the proposed generation policy.**. Mark which transitions are atomic, which are observations, and which can be delivered again. A repeated message and a repeated effect are not the same thing. Selection, claiming, execution, committing, and acknowledging should remain separate words until the actual implementation proves they share a boundary.

## Focused proof plan

Hold a loader unresolved across a write/invalidation, then release it and inspect the accepted generation. Repeat with two cache clients if claiming cross-process behavior. Test an origin outage separately from a cache outage; returning a stale value and returning an empty catalog are materially different contracts.

Preserve the fixture and initial state. Inject one failure at a named point, inspect all relevant effects, then recover using the same logical identity when the contract requires it. A test that only checks an exception can miss leaked durable changes. A test that mocks the critical repository may assume the property it was intended to establish.

## Three additional disturbances

**Dependency unavailable:** choose the dependency this design actually needs. Specify whether the operation fails, queues durably, serves a permitted stale read, or continues in a reduced mode. Define a bound on fallback work so recovery does not overload the next dependency.

**Duplicate or reordered input:** reuse an operation/event identity and vary delivery order. Explain which replays are harmless, which conflicting payloads must be rejected, and which outcomes require reconciliation. Do not promise exactly-once transport when the guarantee is really one durable effect per accepted identity.

**Old worker or client resumes:** let an earlier owner finish after scope, revision, session, or lease ownership changes. Identify the check at application/commit time that prevents obsolete work from taking ownership. Cancellation at launch is not enough to explain this case.

## Recovery and observability

Track hit/miss rates by bounded endpoint category, origin load, loader errors, stale-served outcomes, invalidation age, and rejected stale fills. A high hit rate cannot detect a key that shares the wrong currency or private scope.

Set a hypothetical recovery objective for the authoritative dataset and a separate one for rebuildable projections. State the allowable data-loss window (RPO) and time to useful restored service (RTO), then describe a restore rehearsal that could measure them. Do not claim those objectives are achieved merely because a backup command exists.

After a restore, decide how outstanding receipts, delayed events, and external effects reconcile with the restored state. A database restored to an earlier point can forget a previously accepted operation while an external effect still exists. The recovery plan needs that case, not only row counts after restoring a file.

## Handoff artifact

Write one page containing the failure trigger, expected durable state, exact identity used on retry, distinguishing observation, recovery action, and remaining uncertainty. A teammate should be able to tell whether your evidence comes from source reading, a pure model, a database exercise, or an external integration. Human learning and runtime guarantees remain separate assessments.
