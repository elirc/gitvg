# M4 — Observability you can page on: request metrics that tell the truth + payroll-run signals (mid)

## Context
ADR-0018 gives Atlas a correlation id, a log-based metric port (`IMetrics` → `LoggingMetrics`), and
`/health/live` + `/health/ready`. The only metric emitted is `http.server.request.duration` with tags
`method` and `status` (`src/Atlas.Api/Observability/RequestTelemetryMiddleware.cs`). The pipeline order is in
`src/Atlas.Api/Program.cs`. There are **no payroll-specific signals**: nobody can answer "how long did Kestrel's
prepare take?", "which vendor is slow?" or "how many runs are stuck in Approved?".

## Ticket
> **ATLAS-377** Before Orbis Retail (25k workers) goes live we need to page on: API 5xx rate per route, p95 per
> route, payroll prepare duration and size per vendor, and "run approved but not executed for > 24 h". Every
> error response must carry the correlation id so support can find it.

## Constraints
- Stay behind `IMetrics` (a one-file swap to OpenTelemetry is ADR-0018's promise, so keep it). Don't add an
  APM SDK in this ticket.
- Tags must be **low cardinality**: route *template* (`/api/v1/payroll/runs/{id:guid}`), never the raw path, org
  id or run id.
- No payroll amounts or worker identifiers in logs or tags (INC-005 is the reason).

## Definition of done
1. **A spike test first**, committed as a real regression test. Swap a capturing `IMetrics` into `AtlasApiFactory`
   (`WithWebHostBuilder` + `ConfigureTestServices`). Issue an anonymous `GET /api/v1/payslips/{id}` (expect 401) and
   an authenticated one for a missing id (expect 404). Assert what the metric recorded as `status`, and whether the
   response has `X-Correlation-Id`. Predict the result **before** running it and write your prediction down.
2. Fix whatever the spike shows, so the metric status equals the HTTP status for thrown 4xx/5xx and error
   responses carry the correlation header. Explain the fix in terms of middleware order and what
   `UseExceptionHandler` does to the response.
3. Add a `route` tag from the endpoint's `RouteEndpoint.RoutePattern.RawText`, with `"unmatched"` for 404s that have
   no endpoint.
4. Payroll signals: `payroll.run.prepare.duration` (ms, tags `vendor`, `country`, `outcome`),
   `payroll.run.payslips` (count), and a gauge-like readiness line for runs in `Approved` older than 24 h (where
   should that query live, and how often should it run?).
5. A runbook page `docs/runbooks/payroll-run-slow.md` that uses **only** these signals to diagnose a slow prepare.

## Explain before touching
1. Trace a thrown `NotFoundException` through `ExceptionHandlerMiddleware` → `RequestTelemetryMiddleware` →
   endpoint and back. At the moment the telemetry `finally` runs, what is `Response.StatusCode`?
2. Does the `BeginScope` still cover the log line the exception handler writes? Why or why not?
3. Why must the tag be the route template? Estimate the series count for 41 orgs × 26 runs × 9,800 payslips
   if someone tagged the raw path.
4. Where's the right seam for payroll timing: the endpoint, the use case, or a decorator around
   `IPayrollCalculationVendor`? Which one survives S2's move of prepare into a background job?
5. The metrics are log lines. What happens to them when the log pipeline is capped or down (INC-005)? Does
   that change your view of ADR-0018 Decision 3?

<details><summary>Hints</summary>

- Moving telemetry *outside* `UseExceptionHandler` is one fix. Catching, recording and rethrowing is another.
  Compare what each does to the 500 case.
- `IExceptionHandler` runs after the response is cleared, so headers you set before the throw are gone.
  Re-apply the correlation id from `HttpContext.Items` or use `Response.OnStarting`.
</details>

Sealed answer: `training/_answers/M4.md`
