# Sealed: S3 reference design

## Principles
- **Replicated data is migrated by writing *more* operations, never by rewriting history.** Every migration step is a Yjs transaction
  with a dedicated origin (`"migration:v3"`), idempotent, and deterministic from the current state.
- **Readers before writers** (expand/contract, curriculum 07): every client that might see the new shape must first be able to *preserve* it.
- The schema version is a gate in the handshake (M3). The server refuses clients below `minSchema` before they receive bytes.

## Change 1: `checked` → `status`
| Phase | Release | Clients read | Clients write | Gate to next phase |
|---|---|---|---|---|
| E1 expand | N | `status ?? (checked ? "done" : "open")` | **both** `checked` and `status` (dual-write, `checked = status === "done"`) | ≥ 99.5% sockets on ≥ N for 7 days, `minSchema = N` |
| M migrate | N+1 | same | same, plus a **lazy migration**: on open, for items with `checked` but no `status`, set `status` | the server-side sweep has completed |
| C contract | N+2 | `status` only | `status` only, `checked` left in place (not deleted) | – |

- Old clients in E1: they don't know `status`. y-prosemirror builds the PM node without it, and when that client **edits the item**, the
  `updateYFragment` diff sees `status` in Y but not in PM and **removes** it. That's why E1 must dual-write `checked`: the old client's
  truth (`checked`) survives, and new clients re-derive `status` from it. `minSchema = N` before phase M ends this.
- Never delete `checked` in C. Deleting it saves nothing (tombstones) and would break any N-1 reader during rollback.

## Change 2: `code_block.language`
An additive attribute with a default. Old clients strip it when they edit the block (same mechanism), so: N ships read support + render
`plain` when missing, **without** the picker. N+1 (after `minSchema = N`) enables the picker. There's no data migration at all: absence means `"plain"`.
It's a cheaper design because the default is the migration.

## Who migrates
- **The server on room load** (in `YRooms.join` after `load`, before accepting sockets): a deterministic pass over the fragment, in one transaction.
  It handles docs nobody opens (with a background sweep over `DocState`), and it's the single place with a known schema version.
- **Clients on open**: only for offline-edited content that arrives later. The same function lives in `packages/collab`, keyed by `schemaVersion` stored in a Y.Map
  `meta` (`meta.schemaVersion`), set in the same transaction.
- Concurrent migration by two peers: both set `status = "done"` on the same map key. Same value, and the clientID-LWW picks one: the result is identical.
  The cost is a duplicate struct, which is harmless. It **would** matter for *structural* migrations (wrap/split nodes): two peers each inserting a new wrapper
  gives **two** wrappers. So structural migrations run **server-side only**, behind the version gate, never on clients.
- Idempotency: guard by `meta.schemaVersion >= target` **and** make each step a no-op on already-migrated nodes (check `status !== undefined`).

## The 30-day offline client
It reconnects with `schema = N-2`. It's refused (4426) **before** join, so its IDB with unsynced edits is untouched. It reloads into bundle N+2, which opens
the same IDB. The client-side migration upgrades its local doc (attribute-only steps are safe on clients). The handshake then syncs, and the server's `sync1`
pulls its edits. Structural changes it hasn't seen were already applied server-side, and its edits merge in as ordinary concurrent ops. Test this explicitly.

## Verification
- A property test: random v1 docs (fast-check over the PM-JSON grammar) → migrate on the server and on 0–2 clients concurrently → heal → assert (a) convergence,
  (b) every v1 `checked` maps to the right `status`, (c) the text multiset is unchanged, (d) running the migration twice emits no update.
- A compat test against the **previous release's schema** (`git show vPrev:packages/editor/src/schema.ts`): rendering a migrated doc with the old schema emits no update
  (the test that would have caught INC-005).
- Fleet metrics: sockets by schema version, docs by `meta.schemaVersion`, migration no-op rate.

## Rollback
E1/N: roll back freely (old clients read `checked`, which is still written). M/N+1: roll back to N safely (N reads both). C/N+2: roll back to N+1 only.
Never to N-1, which is why `minSchema` must only move forward after the metric gate.

## Answers
1. In Postgres you control every reader and writer and the data sits in one place. Here the "table" is replicated into devices you can't reach, and old readers
   *actively rewrite* data they don't understand.
2. Yes, it's deterministic for attribute mapping. Concurrent identical map writes converge to the same value, so it doesn't matter. Structural steps aren't safe to run concurrently (duplicate wrappers).
3. A migration that re-runs emits updates on every open, which grows the doc and churns collaborators. Guard it with a version marker **and** node-level checks.
