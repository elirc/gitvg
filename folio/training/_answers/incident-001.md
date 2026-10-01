# Sealed: INC-001, a merge-rule change that reads local state

## Root cause
The RGA placement rule (`rga.ts` `integrateInsert`) must be a **pure function of immutable, replicated data**
(ids + `originLeft`). `deleted` is **replica-local state**: whether a tombstone exists on this replica depends on
whether the delete op has arrived *yet*. `if (cur.deleted) continue;` makes the placement depend on delivery order:
- Left (A) has `a` tombstoned. It scans from the start for `c` (origin = null): it **skips** the tombstone `a`, then meets
  `b` (origin `a`, index 0 > -1, "nested, skip"), reaches the end and appends. Result: **`bc`**.
- Right (B) integrates `c` locally **before** the delete arrives. At `a` it sees a same-origin sibling (both
  origin null) and compares ids: `c`'s id (clock 3) is higher, so `c` goes first. The later delete only hides `a`. Result: **`cb`**.

"Tombstones can't be targets" is true for *visibility*. They are still **structure**: they carry position in the
sequence and anchor other elements' origins. That's the S06 lesson (`resurrection.test.ts`) in a new form.

## Diagnostic path a senior takes
1. Distrust "flaky" on a **property** test. A property failure prints a shrunk counterexample and a seed, which is a gift. Rerun
   with `{ seed, path }` and it fails deterministically.
2. Diff the PR's *test* changes before its code changes. The assertion went from `toBe` (the same string) to comparing
   sorted characters, which is no longer a convergence check. It accepts `bc` vs `cb`.
3. Minimise to 2 replicas and 4 ops (below). Log each replica's `elements` array including tombstones.

Measured on this branch (2026-09-24): with the original assertion, fast-check found a counterexample on **3/3 runs**
(e.g. seed 852192352, after 4–6 tests). With the weakened assertion: 5/5 green. `main`: green with the original assertion.

## Regression test (add as a named example next to the property)
```ts
it("a concurrent insert next to a tombstone lands in the same place on every replica", () => {
  const a = new RGA("a"), b = new RGA("b");
  const o1 = a.insert(0, "a"), o2 = a.insert(1, "b");
  b.apply(o1); b.apply(o2);
  const del = a.deleteAt(0);        // A: "b"   ('a' is a tombstone on A only)
  const ins = b.insert(0, "c");     // B: "cab" (concurrent with the delete)
  a.apply(ins); b.apply(del);
  expect(a.toString()).toBe(b.toString()); // branch: "bc" vs "cb"; main: "cb" vs "cb"
});
```
Restore the original assertion `for (const s of finals) expect(s).toBe(finals[0])`. The multiset check can stay as an
*additional* "no lost characters" assertion, never as a replacement.

## Fix
Revert the `continue`. For the real perf problem (O(n²) from `indexOfId`), keep the rule and make the lookup cheap:
maintain `indexById: Map<string, number>` (rebuilt or shifted on splice), or keep a per-element cached origin
reference. Both read only replicated data. Re-run the fuzzer at 1,000+ runs before merging.

## Postmortem (model)
- **Impact:** the reference CRDT diverged in a workshop. No production data (crdt-101 is only used by the lab page), but it broke the
  artifact that teaches the invariant the product depends on.
- **Why review approved it:** the diff comment stated a true fact ("tombstones can't be targets") about the wrong property
  (visibility vs position). The test change was framed as de-flaking.
- **Detection gap:** a property test was weakened in the same PR as the change it caught. The CI rerun culture ("known flake")
  turned a counterexample into noise.
- **Action items:** (1) CODEOWNERS on `*.convergence.test.ts` and any `fc.assert` change, requiring a second reviewer. (2) CI prints the fast-check
  seed, and a failing property blocks merge with no "rerun" button. (3) Every shrunk counterexample becomes a permanent example test.
  (4) Write it down: "placement rules may read only replicated, immutable fields".

## Interview angle
"A CRDT merge rule is a pure function of replicated data. The moment it reads local state (`deleted`, arrival order,
wall clock), convergence depends on delivery order. We caught it because the fuzzer's counterexample was reproducible,
and we almost didn't because the PR weakened the assertion."
