# INC-005 · "Callouts disappear a few seconds after I add them"

**Branch:** `training/incidents/005-callouts-vanish` · **Severity:** Sev-2 (data loss in a new feature; intermittent)

## Reports (launch day for the Callout block)
- #5301: *"I added a warning callout to the release notes. It showed for a few seconds and then vanished. The text inside is gone too."*
- #5304: *"Callouts work in my personal docs, but in team docs they disappear."*
- #5309 (internal, QA): *"Can't reproduce. I created 20 callouts in a shared doc with a colleague and all of them stayed."*

Server log for the document from #5301 (WS debug, message sizes only):
```
09:41:07.114 ws update doc=cl9-release socket=s-221 bytes=412   ← author inserts the callout
09:41:07.180 ws update doc=cl9-release socket=s-198 bytes=14
09:41:07.192 ws update doc=cl9-release socket=s-201 bytes=14
09:41:07.230 persist   doc=cl9-release state_bytes=48210
```
`s-198` and `s-201` belong to two teammates who had the doc open **since the previous day** and never reloaded. Neither of them
typed anything at 09:41 (their keyboards were idle, according to awareness).
No errors in the server log. No errors in the author's console.

## Suspect PR `d406b42` "feat(editor): callout block" (web-only release, 09:30)
```diff
--- a/packages/editor/src/schema.ts
+  callout: {
+    group: "block",
+    content: "paragraph+",
+    defining: true,
+    attrs: { tone: { default: "info" }, blockId: { default: null } },
+    parseDOM: [{ tag: "aside[data-callout]", … }],
+    toDOM: (node) => ["aside", { "data-callout": "true", "data-tone": …, "data-block-id": … }, 0],
+  },
@@ export const BLOCK_TYPES = [ … "blockquote",
+  "callout",
--- a/packages/editor/src/commands.ts
+export const toCallout: Command = wrapIn(s.nodes.callout, { tone: "info", blockId: makeBlockId() });
+  { type: "callout", label: "Callout", keywords: ["callout", "note", "tip", "warning", "info"], command: toCallout },
--- a/packages/editor/src/export.ts   (+ callout cases for Markdown and HTML)
```
Tests: `toCallout wraps the paragraph with the default tone ✓`, `slash menu offers it ✓`. All 76 editor tests green.

## Your job
1. The two 14-byte updates came from idle clients. What wrote them? Find the code that runs on those clients when a
   remote update arrives. (It's not in this repo's `src/`. Look at y-prosemirror's `sync-plugin.js`.)
2. Reproduce it in Node without a browser: build a doc with the **new** schema containing a callout, hand its state to a
   Y.Doc rendered with the **old** schema (`git show main:packages/editor/src/schema.ts`), and see what the old side emits.
3. Why couldn't QA reproduce it?
4. The feature is live and some users still have day-old tabs. What do you do **in the next hour**? Then: what change to
   the protocol and the release process makes schema additions safe? (Curriculum 07's expand/contract applies, but to clients.)
5. Is anything recoverable? From where?

Sealed answer: `training/_answers/incident-005.md`
