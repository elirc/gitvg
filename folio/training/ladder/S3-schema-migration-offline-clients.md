# S3 · Design: migrating the document schema while offline clients still hold old data

**Rung:** senior · **Time:** 2 days · **Skills:** expand/contract for replicated data (curriculum 07), client fleet management, backward compatibility

## Situation
Product wants two schema changes this quarter:
1. **Rename** `todo_item.checked` (boolean) to `status` (`"open" | "done" | "wontdo"`).
2. **Split** `code_block` into `code_block { language }`: every existing code block gets `language: "plain"`, and the editor gets a picker.

Facts about Folio that constrain you:
- The document lives as Yjs structs in every client's IndexedDB (`apps/web/src/editor/collab.ts:56`) and in `DocState.yUpdate`. There is no
  central "UPDATE all rows" that reaches offline laptops. Some clients come back after 30 days.
- y-prosemirror on a client whose schema doesn't know a node or attribute **deletes or strips** it (INC-005; `sync-plugin.js`
  `createNodeFromYElement` catch). Unknown attributes are dropped from the PM node, and the next local edit of that node can write them back without it.
- There's a legacy path: docs with `yUpdate = null` are seeded from PM-JSON in `DocState.text` (`ws.ts:68-77`), and that seed
  must stay idempotent (review R5).
- There's no protocol or schema versioning yet (M3 builds it; assume it exists).

## Write a design doc covering
1. The **phases** (releases) for each change, what each client version reads and writes in each phase, and the gate between phases.
2. **Who migrates the data**: the server (on room load), each client (on open), or both? What happens when two clients migrate the same
   todo item concurrently? (Remember: a migration is itself a set of Yjs operations, and they merge.)
3. How a **30-day-offline client** with v1 data and unsynced edits rejoins after the contract phase. Where exactly is its data translated?
4. How you **verify** the migration: a property test over random v1 docs (convergence + "no data lost"), and a fleet metric.
5. The **rollback** story for each phase.

## "Explain before touching" questions
1. Why is "rename an attribute" harder here than a column rename in Postgres (curriculum 07)?
2. Is `status` derived from `checked` a deterministic function? If two clients migrate the same item concurrently, do they produce the same Yjs ops,
   and does it matter?
3. What's the danger of a migration that runs on *every* open (idempotency), and how do you make it a no-op the second time?

Sealed answer: `training/_answers/ladder-S3.md`
