# PROJECT_STORIES — Bazaar

Fill each in after you've actually done the review + both incidents. STAR = Situation, Task, Action,
Result. Keep each to what you'd say out loud in ~90 seconds.

## 1. Debugging story — the tag mismatch (Incident 001)

- **Situation:** _(what did on-call see, what did you know at the start)_
- **Task:** _(what were you asked to find)_
- **Action:** _(how did you narrow it from "storefront shows old price" to "read path tags by handle,
  invalidation path invalidates by product id" — name the actual diff you found)_
- **Result:** _(the fix, the regression test, what it would take to make this class of bug impossible again)_

## 2. Security/trade-off story — the shared cache key (Incident 002)

- **Situation:** _(finance/support report, timing-dependent price leak)_
- **Task:** _(root cause, then decide: cache the personalized read differently, or don't cache it at all)_
- **Action:** _(what you chose and why — cite the trade-off between "cache nothing personalized" vs "key
  strictly by customer")_
- **Result:** _(what changed, how you'd prove in a follow-up review that the fix generalizes — not just
  patches this one field)_

## 3. Code review story

- **Situation:** _(the blind review exercise — what severity of findings did you produce vs. the sealed
  answer)_
- **Task:** _(what pattern did you miss — e.g. checking whether a library is *called* at all, not just
  correct in isolation)_
- **Action:** _(what changed in how you review after seeing `training/_answers/review.md`)_
- **Result:** _(concrete: name one thing you'd check on every future cache-touching PR)_

## 4. Agent-caught-bug story (if you run these incidents through an agent)

- **Situation:** _(you asked an agent to implement or review the caching wiring)_
- **Task:** _(what you asked it to verify before trusting its output)_
- **Action:** _(what it got wrong or missed — did it also miss the key/tag mismatch on first pass?)_
- **Result:** _(what verification step actually caught it — reading the diff line by line, or a targeted
  test you wrote yourself)_

## 5. Trade-off / design story — this repo's cache policy

- **Situation:** _(`packages/cache/src/policy.ts` deliberately makes the admin read path uncached — "no
  useful shared hit rate")_
- **Task:** _(evaluate: is that still the right call once personalized pricing exists on the storefront?)_
- **Action:** _(what you'd propose — a third cache scope for per-customer data, distinct from "cached" and
  "uncached")_
- **Result:** _(how you'd defend that choice under "why not just cache everything for 30 seconds?")_
