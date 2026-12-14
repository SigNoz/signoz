---
name: migrate-page-to-dashboard-entity
description: Replace a page that hand-assembles charts (its own widget configs, grid, panel components) with a dashboard entity mounted through DashboardContainer. Use when a page like the cost meter breakdown or an LLM/APM overview renders a fixed set of charts, when someone asks to "make X a dashboard", "turn this page into a system dashboard", or "embed a dashboard in this page", or when a page duplicates panel code that DashboardContainer already has.
---

# Migrate a page to a dashboard entity

The page stops owning charts. It builds or fetches one `DashboardtypesGettableDashboardV2DTO` and mounts `DashboardContainer` from `src/pages/DashboardPage/DashboardContainer` read-only, with `controls` deciding what renders. Worked example: `src/container/MeterExplorer/Breakdown` (built in the frontend) and `src/container/LLMObservability/Overview` (served by the API).

## 1. Pick where the dashboard comes from

| The panels are | Source | Example |
| --- | --- | --- |
| Fixed, known at build time, no per-org content | Build the DTO in the frontend, `dashboard.ts` beside the page | `Breakdown/dashboard.ts` |
| Served by the backend as a system dashboard | `useGetSystemDashboard({ name })` | `Overview/hooks/useSystemDashboard.ts` |

Either way the container reads the dashboard back from react-query, never from props or Zustand (`.claude/rules/frontend-state.md`). The host passes a `DashboardQuerySource` (`{ queryKey, select }`, module-level so it is referentially stable) as `querySource`.

## 2. Inventory the old page

Before deleting anything, list what depends on it:

```bash
# From the repo root: the page lives under frontend/, the e2e suite at the root.
grep -rn "<PageDir>/" frontend/src tests/e2e --include=*.ts --include=*.tsx -l
```

Expect: widget config files (`graphs.ts`, `*.config.ts`), styles, unit tests, story mock data that imports the widget configs, and e2e drivers that locate sections or panels by the page's own test ids. Each one is a step below.

## 3. Build the DTO (frontend-built source)

- Describe the page as data first: sections → panels (`{ id, name, metric, unit }`), then map that to the DTO with small builders (`buildQuery`, `buildPanel`, `buildGridLayout`). Readers compare the table, not the JSON.
- `id` is the page slug (`cost-meter-breakdown`), the same shape an API-served page stamps (`llm-observability-overview`): the store keys persisted per-dashboard state on it, and server ids are UUIDs, so a slug never collides. `source: system`, `locked: true`, `schemaVersion: 'v6'`.
- Panel ids are stable slugs (`total-log-size`); layouts reference them with `content: { $ref: '#/spec/panels/<id>' }`. Section test ids derive from the first panel id, which e2e drivers rely on (step 7).
- Grid math uses `GRID_COLS` from `DashboardContainer/patchOps`; name the panel sizes (`TOTAL_PANEL_SIZE`), don't inline 4/6/12.
- Units come from `UniversalYAxisUnit` (`components/YAxisUnitSelector/types`), enums from `api/generated/services/sigNoz.schemas` (alias the long names at the import).
- Put the constant in the cache so the container can observe it:

```ts
const QUERY_KEY = [PAGE_DASHBOARD_ID];
const QUERY_SOURCE: DashboardQuerySource = { queryKey: QUERY_KEY, select: identity };
useQuery(QUERY_KEY, () => PAGE_DASHBOARD, { initialData: PAGE_DASHBOARD, staleTime: Infinity });
```

For an API-served dashboard, `select` stamps a fixed `id` onto the response instead (system dashboards have none).

## 4. Mount it

```tsx
<DashboardContainer
	dashboard={dashboard}
	refetch={noop /* or the query's refetch */}
	querySource={QUERY_SOURCE}
	readOnly
	controls={withControls(CHARTS_ONLY, { toolbar: { autoRefresh: false } })}
/>
```

- Start from a preset in `DashboardContainer/controls/presets.ts`: `EMBEDDED` keeps the panel menu and drilldown, `CHARTS_ONLY` leaves bare charts that still zoom. Override single items with `withControls`.
- `readOnly` already hides every writing control; don't repeat that in `controls`.
- Keep page chrome (banners, notices, date warnings) above the container in the page; nothing goes inside it. A new element that hosts might want off is a control, see the `add-dashboard-control` skill.
- The tab title is set by `DashboardPage` only; an embedded mount never changes `document.title`.

## 5. Delete the old chart code

Widget config files, per-chart components, grid styles, and the `.styles.scss` they used. Move what survives (a notice, a banner) to a CSS module. Nothing should still import the deleted files after step 2's grep comes back empty.

## 6. Tests

Mock `pages/DashboardPage/DashboardContainer` with a stub that echoes `dashboard.id`, `readOnly` and `controls` into data attributes, then assert:

- the mount is read-only with the expected id;
- the resolved controls (`resolveControls(controls, true)`) hide and show what the page intends;
- page chrome is still there;
- for a frontend-built DTO: every panel is placed exactly once and the section titles are in order (see `Breakdown/__tests__/BreakDown.test.tsx`).

## 7. Stories and e2e

- Story mock data that imported the old widget configs now builds its own query, or derives it from the new DTO; `query_range` handlers answer per panel.
- Drivers under `tests/e2e/drivers/` that used the page's section test ids switch to the container's: `dashboard-section-sec-<first panel id>`; keep a comment pointing at `dashboard.ts` so the mapping stays traceable.

## Verify

```bash
pnpm exec tsc --noEmit -p tsconfig.json
pnpm exec jest <page dir>
pnpm exec oxlint <page dir>
```

Then open the page: panels render under the global time range, sections match the old order, and nothing from the old page is reachable by its old test id.
