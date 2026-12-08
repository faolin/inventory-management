# Patterns and fixes

How to judge each scanner finding, and which fix to propose. Section 1 lists the repo conventions every suggested fix should follow.

## Contents
1. Repo conventions
2. Performance patterns
3. Reuse patterns
4. Consistency findings

---

## 1. Repo conventions

Fixes should fit how this codebase already works. Read `CLAUDE.md` and `client/CLAUDE.md` if you need the details.

- **Component style:** `export default { name, setup() { ...; return {...} } }` (Composition API). Some components use `<script setup>`. Report the mix as a consistency finding, and write new code in the `setup()` style unless the user decides otherwise.
- **API calls:** only through `client/src/api.js`. Never `axios` directly in a component.
- **Shared state:** module-level singleton composables in `client/src/composables/` (`useFilters`, `useI18n`, `useAuth`). A new shared helper that needs reactive locale (`t`, `currentLocale`, `currentCurrency`) belongs in a composable, or takes them as arguments. A pure helper belongs in `client/src/utils/`.
- **Money:** `formatCurrency`, `formatCurrencyWithDecimals` and `convertAmount` from `client/src/utils/currency.js`, with `currentCurrency` from `useI18n`. Never `toLocaleString()` on money, because it follows the browser locale.
- **Text:** every user-facing string goes through `t()`, with keys in both `client/src/locales/en.js` and `ja.js`. Product, customer and warehouse names go through `translateProductName`, `translateCustomerName` and `translateWarehouse`.
- **Keys:** `v-for` uses a unique, stable key such as `sku`, `id` or `month`, never the index alone.
- **Dates:** check that a date is valid before calling `.getMonth()` or formatting it.
- **Component size:** `client/CLAUDE.md` says to extract a component when the template is over 100 lines or the logic over 150, when it is reused, or when it has a distinct responsibility.
- **Who edits `.vue` files:** the vue-expert agent. Write each fix so that it could be pasted into a brief for that agent.

## 2. Performance patterns

### Method called in the template (`template-method-calls`, `-iterating`)
Template expressions re-run on every render of the component. A function that filters or sorts arrays, such as `getOrdersByStatus(s)` or `getForecastsByTrend(t)`, does that work again each time any reactive dependency changes, and once per call site.
- **Fix:** turn it into a `computed` that derives everything in one pass. For example, `ordersByStatus = computed(() => groupBy(orders.value, 'status'))`, then use `ordersByStatus.value.Delivered?.length` in the template. Computeds are cached until their inputs change.
- **Not worth it:** cheap pure formatters (`formatCurrency`, `formatDate`, `t`). Precomputing them adds code for no visible gain. Dismiss these.

### v-for over an expression (`vfor-computed-source`)
`v-for="x in list.filter(...)"` or `getX().slice(0, 5)` rebuilds the array on every render, and creates new objects each time.
- **Fix:** use a computed list.

### Keys (`vfor-no-key`, `vfor-index-key`)
A missing key or an index key makes Vue reuse DOM nodes by position. When the list is filtered, sorted or spliced, component state and inputs end up attached to the wrong rows.
- **Fix:** key by a natural unique id. If the natural key can repeat (for example the same SKU twice in an order), combine it with something unique.
- **Lower priority:** an index key on a static list that is never reordered. Say so.

### v-if with v-for on the same element (`vfor-with-vif`)
In Vue 3, `v-if` is evaluated before `v-for`, so the condition can't see the loop variable. This is a correctness bug, not only a performance one.
- **Fix:** filter through a computed, or move `v-if` to a wrapping `<template>`.

### Deep watchers (`deep-watch`)
`{ deep: true }` walks the whole object on every change. Combined with a handler that calls the API, it can cause repeated reloads.
- **Fix:** watch the specific fields, `watch(() => [a.value.x, b.value.y], ...)`, or watch a computed key.

### Inline object bindings (`inline-bindings`)
Long `:style="{...}"` and `:class="{...}"` literals create new objects on every render and hide logic in the template.
- **Fix:** a computed, or a small function that returns a class name.
- **Impact:** mostly a readability gain at this data size. Rate it Low unless the binding sits inside a large `v-for`.

### Eager route imports (router section)
`import Dashboard from './views/Dashboard.vue'` for every route puts all views in the initial bundle.
- **Fix:** `component: () => import('./views/Dashboard.vue')`. Vite then splits each view into its own chunk. Keep the landing route eager if first paint matters. Verify with `npx vite build`, which lists one chunk per view.

### Leaks (`listener-leak`, `interval-leak`)
An `addEventListener` on `window` or `document`, or a `setInterval`, with no cleanup in `onUnmounted` keeps running after the user navigates away, and accumulates each time they come back.
- **Fix:** remove the listener or clear the interval in `onUnmounted`. Rate it High: it is a real bug.

### Large data in deep reactivity
For big arrays that are replaced wholesale and never mutated item by item, `shallowRef` avoids deep proxying. In this app the datasets are small (250 orders), so mention this only if a view is visibly slow.

## 3. Reuse patterns

### Same helper in several files (duplicate functions and code blocks)
Treat "N definitions, M distinct bodies" as follows:
- **Identical bodies:** move the helper to one place and import it. Pick `utils/<topic>.js` for pure functions, or a composable when it needs `t`, `currentLocale` or other reactive state.
- **Bodies that drifted:** this is the more urgent case. List the differences, such as one copy guarding against invalid dates and another not, or one using the app locale and another the browser's. Propose the single correct version.
- **Same name, unrelated job:** for example `loadData` in every view is expected. Dismiss it.

Common candidates in this repo:
- `formatDate` should follow the app locale, check that the date is valid, and accept options for its format. It belongs in `utils/` or `useI18n`.
- `translateCategory` and `translatePriority` are maps from data values to `t()` keys. They belong in `useI18n`, next to `translateProductName`.
- `getStockStatus` and `getStockStatusClass` encode a business rule (quantity versus reorder point) and belong in a util shared by Inventory and its modal.

### Repeated markup
The same table or card structure in several views, or a modal shell (overlay, container, header with title and close button, body, footer) copied into every modal.
- **Fix:** a base component with slots. For example, a `BaseModal.vue` with `isOpen` and `title` props, a `close` event, and `default` and `footer` slots. The detail modals then keep only their body content. Rate it Medium for reuse, and High if the copies have already drifted (different close behaviour, z-index, or Escape key handling).

### Repeated CSS (identical CSS rules)
Scoped styles copied across files, such as `.modal-overlay`, `.modal-header` and `.btn-secondary` in six modals.
- **Fix:** if a base component is introduced, the CSS moves with it. Otherwise move the shared rules to the global styles in `App.vue` or a shared stylesheet. Point out the copies that differ slightly, because those are the risk.

### Oversized components (`large-template`, `large-script`)
Propose a split only when a clear child component emerges. Name it, list its props and events, and say what moves into it. Examples: a chart card, a section with its own table, or a form. Logic that isn't tied to rendering, such as data loading and derived stats, can move to a view-specific composable (`useDashboardData`). That keeps the component focused on markup.

## 4. Consistency findings

These are neither performance nor reuse, but they make the other fixes harder. Report them briefly, as Low.
- `options-api` or mixed API styles, and `<script setup>` mixed with `setup()`.
- `direct-axios` and `hardcoded-url`, which bypass `api.js`.
- `to-locale-string` on money.
- `console-log` left in components.
