# INC-001 · "The CRDT lab doesn't converge any more"

**Branch:** `training/incidents/001-lab-panes-diverge` · **Severity:** Sev-2 (correctness of the reference CRDT; blocks the onboarding workshop)

## Report
Workshop facilitator, #eng-onboarding, Thursday 10:12:
> Running the 🧪 crdt-101 lab for new hires. Typed `ab` in the left pane while connected, so both panes showed `ab`.
> Clicked "Disconnect ✂️". Left pane: deleted the `a`. Right pane: typed `c` at the very start. Clicked "Reconnect 🔗 (2 queued)".
> **Left shows `bc`, right shows `cb`**, and the badge still says "diverged — reconnect to converge" after reconnecting.
> Everyone saw it on the projector. Last month the same exercise converged every time.

## What CI saw on the merge commit
```
@folio/crdt-101  test         ✓ convergence.test.ts (3 tests)   ✓ rga.test.ts   ✓ resurrection.test.ts   10 passed
@folio/crdt-101  test:convergence  ✓ property: any interleaving of any ops → all replicas converge (300 runs)
```
CI history for the PR: the first push had `convergence.test.ts` red ("Property failed after 4 tests"). The author commented
*"known flake on concurrent-insert ordering, fixed in 2nd commit"*. The second push was green and got approved.

## Suspect PR `a338859` "perf(crdt-101): skip tombstones in integrateInsert; de-flake convergence fuzzer"
```diff
--- a/packages/crdt-101/src/rga.ts
@@ -119,6 +119,9 @@ export class RGA {
     for (; i < this.elements.length; i++) {
       const cur = this.elements[i]!;
+      // Tombstones are invisible and can never be an insert target, so skip them without paying for an
+      // origin lookup (indexOfId is O(n), which made long-lived documents O(n²) to integrate into).
+      if (cur.deleted) continue;
       const curOriginIndex = cur.originLeft ? this.indexOfId(cur.originLeft) : -1;
--- a/packages/crdt-101/src/convergence.test.ts
-          // Convergence: every replica ends identical.
-          for (const s of finals) expect(s).toBe(finals[0]);
+          // Convergence: every replica ends with the same content. The relative order of CONCURRENT inserts
+          // is an implementation detail of the tie-break (and was flaky here), so compare the multiset of
+          // characters rather than the exact string — no replica may lose or gain a character.
+          const content = (s: string) => [...s].sort().join("");
+          for (const s of finals) expect(content(s)).toBe(content(finals[0]!));
```
Reviewer comment: *"Nice perf win. Makes sense that tombstones can't be targets."*

## Your job
1. Reproduce the facilitator's exact scenario as a **deterministic** unit test against `RGA` (no fast-check) on this branch.
   Then run it on `main`.
2. Explain the mechanism: why is "tombstones can never be an insert target" true, yet skipping them changes the result?
   Which replica computes a different position, and from which piece of *local* state?
3. Was the fuzzer flaky? Run the original assertion on this branch and on `main` a few times and report what you see.
4. Fix it. If you still want the performance gain, get it **without** reading any replica-local state in the placement rule.
5. Write the postmortem: impact, why review approved it, detection gap, and action items (think about what a test
   change inside a perf PR should trigger).

Checkout: `git switch training/incidents/001-lab-panes-diverge` (clean tree), then `pnpm --filter @folio/crdt-101 test`.
Sealed answer: `training/_answers/incident-001.md`
