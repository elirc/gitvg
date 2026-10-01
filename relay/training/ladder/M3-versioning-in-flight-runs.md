# M3: Publishing v2 while v1 runs are in flight

**Context.** `POST /api/relays/:id/publish` (`routes/relays.ts:92-127`) flips a draft to `published`. There can be many "published" versions, and "live" means
"highest number". Runs pin `versionId` at trigger time (`relays.ts:143`, `webhooks.ts`). Nothing defines what happens to (a) runs already executing v1,
(b) runs queued on v1 but not started, (c) runs that are `waiting`/`retrying` on v1 for hours, or (d) replays of v1 runs. Incident 001 is what an ad-hoc answer looks like.

**Ticket.** "Define and implement the version policy for in-flight runs, and show the builder what will happen *before* they publish."

**Constraints**
- Default policy must never re-execute a completed side effect or skip an uncompleted one.
- Support #412 is real: builders want to push a fix to runs that failed on v1.
- No breaking change to the existing `POST /api/runs/:id/replay` contract (`relays.ts:152-175`).

**Definition of done**
- [ ] A written policy: *pin* (default: in-flight runs finish on their version), *drain* (optionally pause new triggers until v1 runs finish), *migrate* (an explicit, per-run,
  dry-run-first operation with a step mapping). Record the choice on the Run.
- [ ] Publish response and builder UI show: "N runs in flight on v1 will finish on v1".
- [ ] "Retry failed runs on v2" = a bulk *replay* with a dry-run plan listing which steps will fire again and which idempotency keys change (and why they change: review #5).
- [ ] A `RelayVersion.status` lifecycle: draft → published → **retired** (no new runs, in-flight allowed), plus an index for "live version" lookups.
- [ ] Tests: publish during an in-flight run; a replay onto v2 of a v1 run that failed at step 2.

**Explain before touching**
1. For each of (a) to (d) above, what does main do today? Cite lines.
2. What would a Temporal-style `patched("add-sales-email")` marker look like in Relay's JSON definitions? When is it better than pinning?
3. A replay creates a new runId. Which connectors will re-send? Is that right for "retry my failed run", and for "re-run this for a new customer"?
4. What must the API return so the web builder can warn *before* publish? Design the response.

<details><summary>Hints</summary>

- `idempotency.ts:24` builds vendor keys from the run id. A replay that should be "the same logical run" needs the *original* run's key namespace.
</details>

Answer: `../_answers/ladder-M3.md`
