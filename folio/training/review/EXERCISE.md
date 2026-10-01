# Blind review: Folio sync layer (60 min)

You're the new staff engineer. Product is about to market Folio as "offline-first, never lose a keystroke". Before
that claim goes out, review the code that makes it: the sync path and the history/ops features.

**Scope (read these, in this order):**
`packages/collab/src/{protocol,provider,offline,history,security,health,backup}.ts` →
`apps/api/src/{ws,yroom}.ts` → `apps/api/src/routes/versions.ts` → `apps/web/src/editor/{collab.ts,ProseMirrorView.tsx}` →
`apps/web/src/Editor.tsx` → the tests next to each file → `docs/sync-protocol.md`, `docs/runbooks/sync-operations.md`.
Skip `packages/shared` (ACL/tree). Authorization is already covered by other labs, so give it at most one finding.

**Rules**
- 60 minutes, timer on. You may run the tests (`pnpm --filter @folio/collab test`) and write throwaway tests.
- For every finding: **severity** (P0 data loss/corruption · P1 wrong behaviour users will hit · P2 ops/perf · P3 hygiene),
  **evidence** (`file:line`), **mechanism** (what actually happens, step by step) and **why it matters in production**.
- Mark any finding you *proved* (a test or script) with ✅ and any you *reasoned* with 🧠.
- Also list up to 3 places where **the docs or tests claim something the code doesn't do**.

**Deliverable:** `training/review/MY_FINDINGS.md`, ranked by severity. Then fill in `COMPARE.md`.

Hints (only if you're stuck at minute 40): <details><summary>open</summary>

- Follow one offline edit from keystroke to Postgres. Which message carries it?
- What happens to a message that arrives before `rooms.join` resolves?
- `history.test.ts`, the restore test: what does it assert, and what doesn't it?
- `grep -rn setCanEdit apps/`
</details>

Sealed model review: `training/_answers/review.md`
