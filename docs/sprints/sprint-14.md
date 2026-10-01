# Sprint 14 — Accessibility, i18n & UX Polish

**Branch:** `sprint-14/a11y-i18n-polish` · **Size:** L · **Follows:** [00-workflow.md](00-workflow.md)

**Goal:** A global product for global users: WCAG 2.1 AA accessibility with CI enforcement, internationalization (en/es/de) with locale-correct dates/numbers/currency everywhere, dark mode, mobile pass, and the component library consolidated into `packages/ui` with Storybook. Also the sprint that teaches **safe mechanical refactoring across 100+ files**.

---

## Phase A — Setup

Issues:
1. `A11y audit + fixes to WCAG 2.1 AA; axe in CI`
2. `i18n: next-intl, en/es/de, all strings externalized`
3. `Locale-aware formatting: Intl.* for dates/numbers/currency everywhere`
4. `Dark mode + mobile-responsive pass on 5 core flows`
5. `packages/ui consolidation + Storybook with interaction tests`

## Phase B — Commit sequence

### Track 1 — Accessibility (commits 1–7)
| # | Commit | Contents / notes |
|---|--------|------------------|
| 1 | `test(a11y): axe-core in playwright on all routes — committed FAILING, allow-listed` | audit-first, S13-style: the failures ARE the findings list; allowlist shrinks to zero by commit 7 |
| 2 | `fix(a11y): semantic structure — headings, landmarks, skip link` | |
| 3 | `fix(a11y): focus management — dialogs trap+restore, wizard steps announce` | the hire wizard is the hard case |
| 4 | `fix(a11y): keyboard navigation on tables and approval inboxes` | roving tabindex on the data table |
| 5 | `fix(a11y): ARIA on custom components — combobox, date picker, toasts (live regions)` | |
| 6 | `fix(a11y): color contrast + reduced-motion support` | token-level fixes so dark mode inherits them |
| 7 | `test(a11y): allowlist empty — axe is now a required check` | |

### Track 2 — i18n (commits 8–13)
| # | Commit | Contents / notes |
|---|--------|------------------|
| 8 | `feat(web): next-intl wiring — locale routing, en messages file` | |
| 9 | `refactor(web): externalize all UI strings (codemod-assisted)` | the 100+ file commit; body documents the codemod, its escape hatches, and the snapshot safety net used to verify no visual diffs |
| 10 | `feat(web): pseudo-locale mode — find hardcoded strings and overflow` | `en-XA`-style accents+expansion; CI smoke on core pages |
| 11 | `refactor(shared+web): all date/number/currency display via Intl.* formatters` | deletes every hand-rolled formatter; Money.format(locale) added; ICU plurals for counts |
| 12 | `feat(web): es + de translations + language switcher + per-user locale setting` | |
| 13 | `test(e2e): locale switch — strings, dates, currency all localize` | |

### Track 3 — Polish & design system (commits 14–18)
| # | Commit | Contents / notes |
|---|--------|------------------|
| 14 | `feat(web): dark mode — CSS variables + prefers-color-scheme + toggle` | tokens only; zero per-component color literals remain |
| 15 | `refactor(ui): extract 10 core components to packages/ui` | Button, Input, Select, Dialog, Table, Toast, EmptyState, StatTile, Badge, DatePicker |
| 16 | `feat(ui): storybook with interaction tests for the 10 components` | play-functions assert keyboard behavior — a11y locked in at the component level |
| 17 | `fix(web): mobile-responsive pass on the 5 core flows` | dashboard, workers, hire wizard, approvals, payslips |
| 18 | `chore(web): table density option + empty/loading/error state consistency sweep` | |

Plus: `docs: ADR-0013 i18n architecture; curriculum note sprint 14`.

## Phase C — Draft PR

"How to review": commit 1's failing-test list first (the findings) → track 1 fixes → **commit 9's codemod methodology** (read the body before the diff — do NOT try to review 100 files line-by-line; review the codemod and the spot checks) → Intl refactor (11) → Storybook.
PR body teaches explicitly: *how to review a mechanical mega-commit differently from a logic commit.*

## Phase D — Teaching comments (~16)

Key placements:
- failing-allowlist pattern — 📘 same audit-first shape as S13; making the wall of failures visible and burning it down
- focus trap/restore — ⚠️ the #1 dialog a11y bug; where focus goes on close
- live regions for toasts — 📘 what screen readers announce and when; polite vs assertive
- roving tabindex — 📘 one tab stop per widget, arrows inside; why 40 tab presses per table row is hostile
- codemod commit — 🔍 review-lens: for mechanical changes, review the *transform* + sample outputs + safety nets, not every hunk; 📘 snapshot tests as a refactor harness, deleted after
- pseudo-locale — 📘 finds hardcoded strings and layout overflow *before* translators do
- ICU plurals — ⚠️ `1 items` bugs; why `count === 1 ? … : …` in code is wrong (Polish has more plural forms than English)
- Intl.NumberFormat currency — 🔗 Money (S7) finally displays correctly: `1.234,56 €` vs `€1,234.56` — formatting is locale, value is minor units; the separation pays off
- CSS variables — 📘 dark mode is a token swap, not a component rewrite — *if* you never hardcoded colors
- Storybook play functions — 📘 interaction tests at the component boundary catch regressions E2E is too coarse for

## Phase E — Planted debate

**Thread: "Translate the backend? (emails, validation errors, PDFs)"**
- UI-only: contained scope; but emails and error messages arrive in English for a German employee.
- Full-stack: locale must flow through API, jobs, and templates — real plumbing.
- **Resolution:** UI + emails now (locale stored per user, S10 templates take a locale param); API validation errors and PDFs filed as scoped issues. Lesson: *i18n is a lifecycle, not a sprint — but the string-externalization debt must never be re-accrued.*

## Phase F/G — Finalize

- Squash: `feat(sprint-14): accessibility (AA), i18n en/es/de, design system (closes #…)`
- Deferred issues: RTL support; PDF localization; API error message localization; fr/pt locales.
- Flaw ledger: empty at this point — confirm in recap.

**Recap "one big idea":** accessibility and i18n are architectures, not features — tokens, semantics, and externalized strings decide whether they're cheap or impossible.
