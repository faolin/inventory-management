---
name: vue-component-analyzer
description: Analyze Vue 3 component structure in client/src and produce a ranked report of performance and code-reuse optimizations (oversized components, template method calls that should be computed, v-for key problems, deep watchers, eager route imports, helpers and CSS duplicated across components, candidates for composables, utils or shared base components). Use this whenever the user asks to audit, review, analyze, refactor-plan, clean up, speed up or "optimize" the Vue frontend or specific .vue files, asks what to extract into composables/components, asks why a view is slow or re-renders too much, or wants to reduce duplication across views and modals - even if they don't say "analyze". Produces a report only; it does not edit code.
---

# Vue component analyzer

Produce an evidence-based report of performance and code-reuse improvements for the Vue 3 frontend. The value of this report is that every suggestion is real (verified in the code), located (file:line), and ranked by what it actually buys in *this* app. A long list of generic Vue tips is worth much less than five findings someone can act on.

This skill reports; it does not change files. In this repo, any change to a `.vue` file goes through the **vue-expert** agent (CLAUDE.md), so write each fix so that it could be handed to vue-expert as-is.

## Workflow

### 1. Scope

Default to the whole frontend, `client/src`. If the user names files, a view or a feature, focus the report on those, but still run the scan on `client/src`: cross-file duplication is only visible from there.

### 2. Run the scanner

```bash
node .claude/skills/vue-component-analyzer/scripts/analyze.mjs client/src
```

Add `--json` if you want to process the output programmatically. The script is plain Node with no dependencies. It reports:
- per-component sizes (template, script and style lines), API style, and counts of ref, computed and watch;
- per-component findings: `large-template`, `large-script`, `template-method-calls`, `template-method-calls-iterating`, `vfor-no-key`, `vfor-index-key`, `vfor-with-vif`, `vfor-computed-source`, `inline-bindings`, `deep-watch`, `options-api`, `direct-axios`, `hardcoded-url`, `console-log`, `to-locale-string`, `listener-leak`, `interval-leak`;
- cross-file findings: functions with the same name defined in several files (with how many distinct bodies), identical code blocks, identical CSS rules, and route components imported eagerly.

The script is a regex heuristic. It finds candidates quickly and the same way every time. Treat each item as a lead to check, not a conclusion.

### 3. Verify by reading the code

Open the files behind the findings you intend to report and confirm each one. Typical traps:
- **Method calls in the template:** `formatCurrency(x)` called 12 times is cheap and normal. `getOrdersByStatus('Delivered')` filtering 250 orders on every render is the real cost. The `-iterating` kind marks calls whose body loops over data, but read the function before you claim a cost.
- **Same name, different bodies:** "same function name, 7 distinct bodies" may be a genuine duplicate that drifted, or functions that only share a name. Compare the bodies and say which.
- **Index keys:** an index key on a static list that never reorders is harmless. Also check whether the natural key repeats (orders can list the same SKU twice), because then the "fix" creates duplicate keys.
- **Size thresholds:** a long template is a reason to look at the component, not a finding in itself. Report a split only when you can name the child component, its props and what it simplifies.

Drop anything you can't confirm. If something is plausible but unverified, label it that way.

### 4. Judge the impact for this app

The data is small: 32 SKUs, 250 orders, in memory, no virtualization needed. So rank by what changes for a user or a maintainer, not by textbook purity:

- **High:** a correctness risk disguised as a performance issue, such as unstable keys on lists that reorder, listener or interval leaks, or a deep watcher that triggers API reloads. Also work repeated on every render of a hot view. Also duplication that has already drifted, where copies of the same helper now behave differently: that is a bug waiting to happen.
- **Medium:** duplication that will drift next, such as the same helper or CSS block in three or more files. Also oversized components where a clear child component falls out. Also lazy-loading routes, which cuts the initial bundle.
- **Low:** micro-optimizations with no visible effect at this data size. Mention them briefly or leave them out.

For the patterns and the fix to propose for each finding type, read `references/patterns.md`. It also lists this repo's conventions, which the fixes should follow: utils, composables, i18n, currency helpers, and the `setup()` style.

### 5. Write the report

Use this structure. It lets the user scan the top findings, then hand individual fixes to vue-expert.

```markdown
# Vue component analysis: <scope>

## Summary
<3-5 sentences: overall health, the biggest wins, and anything urgent.
State how many findings were verified and how many scanner hits were dismissed.>

## Top recommendations
| # | Finding | Type | Impact | Effort | Files |
|---|---------|------|--------|--------|-------|
| 1 | ... | Performance / Reuse / Consistency | High / Med / Low | S / M / L | file:line, ... |

## Findings

### 1. <Short title>
- **Where:** file:line (all locations for a duplicate)
- **What:** what the code does now, quoting a short snippet if it helps
- **Why it matters here:** the concrete cost or risk in this app
- **Suggested change:** the specific refactor: new file or function name and signature, what moves where, what replaces what. Include a short before and after snippet when the change is not obvious.
- **Verify:** how to check that it works (build, tests, the view to click through)

<one section per finding, in the same order as the table>

## Dismissed scanner hits
<one line each: what the scanner flagged and why it's not worth changing>

## Suggested order of work
<group the fixes into a few steps that can each be done and verified separately, noting which are .vue changes for vue-expert>
```

Keep the "Why it matters here" honest. If something is a consistency or readability improvement rather than a speed-up, say so; don't dress it up as performance.

## When the user gives a narrower request

- **"Why is X slow?"** Focus on that view: re-render triggers (watchers, reactive sources), template work, the data loading pattern. Run the scanner anyway for the numbers, but the report can be shorter.
- **"What should we extract?"** Lead with the reuse findings: shared helpers become `utils/` or composables, repeated markup becomes child components, repeated modal CSS becomes a base component or shared styles.
- **One file:** still report cross-file duplicates that involve it, since that's where reuse wins come from.
