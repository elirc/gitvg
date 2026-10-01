# J3: Give a step its own retry policy and a call timeout

**Context.** Every step gets the same policy: `MAX_ATTEMPTS = 4`, backoff 1 s/2 s/4 s (`apps/engine/src/executor.ts:18-37`). No vendor call has a timeout
(`packages/connector-sdk/src/http.ts:76`). A customer's CalendarLite step sometimes takes 20 s legitimately. A MailPost send should never take more than 10 s.

**Ticket.** "As a builder, I can set per-step `retry: { maxAttempts, timeoutMs }` in the relay definition. Defaults stay as today, plus a default 30 s timeout. A timed-out call is
retried like `VendorDown`, and the run history shows each attempt."

**Constraints**
- Additive schema change: existing published versions (no `retry` field) must parse and behave exactly as before (`RelayStepSchema`, `packages/shared/src/relay-def.ts`).
- The timeout must actually **abort** the request (`AbortSignal.timeout`), not just stop waiting for it.
- Bounds: `maxAttempts` 1 to 10, `timeoutMs` 1,000 to 120,000. Reject others at draft save (422).

**Definition of done**
- [ ] Schema + validation + an executor change. `step.retry` events include `{attempt, reason}`.
- [ ] Unit tests: the policy override is honoured, a timeout → `VendorDown` → retried, `maxAttempts: 1` → no retry, an old definition → the default behaviour.
- [ ] Lab: `farm -Chaos '{"calendarlite":{"latencyMs":40000}}'` with `timeoutMs: 5000, maxAttempts: 2` → the run fails in about 11 s instead of hanging.

**Explain before touching**
1. A timed-out `POST /v1/emails`: did MailPost send the email? What makes retrying it safe, and for which connectors is it *not* safe?
2. Where does the timeout belong: `makeHttp`, the connector, or the executor? What does each choice make impossible?
3. Retries now exist in the step (executor) and, after incident 004's lesson, maybe at the run level. How many vendor calls can one step make in the worst case?
4. What changes for a run that was *already in flight* on the old engine when you deploy this?

<details><summary>Hints</summary>

- `ConnectorError("VendorDown", …)` is already what `http.ts` throws on network errors. An abort is a network error.
- Link: [curriculum 14](../../../../opusorganize/apprenticeship/curriculum/14-load-backpressure-timeouts.md) (timeouts shorter than the caller's, one retry layer).
</details>

Answer: `../_answers/ladder-J3.md`
