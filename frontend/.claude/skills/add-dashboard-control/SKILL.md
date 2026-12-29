---
name: add-dashboard-control
description: Add or change a host-toggleable control on the embeddable DashboardContainer (header, title row, toolbar, dashboard/section/panel actions, view modal). Use when a new element renders inside DashboardContainer, when a host page (system dashboard, cost meter) needs to hide something, or when DashboardControls, DEFAULT_CONTROLS, CONTROL_WRITES_DASHBOARD or the presets change.
---

# Add a dashboard control

Everything lives under `src/pages/DashboardPage/DashboardContainer/controls/`. The rule that applies is [`.claude/rules/dashboard-controls.md`](../../../../.claude/rules/dashboard-controls.md).

## Steps

1. **Declare** the control in `DashboardControls` (`types.ts`), in the group where it renders. Panel actions are keyed by `PanelActionId`, so a new panel menu item is already a control.
2. **Default** it in `DEFAULT_CONTROLS` and classify it in `CONTROL_WRITES_DASHBOARD` (`dashboardControls.ts`). `true` means the control edits the dashboard and a read-only mount hides it whatever the host asked. The compiler fails until both have the key.
3. **Read** it at the render site:
   - one control: `useDashboardControl('group.item')`
   - a group: `useDashboardControlGroup('group')`, then branch on its keys

   Hide the element when the control is off. Do not reach for `readOnly` or `isEditable` here; those decide disabled + reason, not visibility.
4. **Dependents** (a control that is meaningless without another) go in `resolveControls`, next to the Rename/title rule, with a case in `__tests__/dashboardControls.test.ts`.
5. **Presets** (`presets.ts`): turn it off in `EMBEDDED` when the host page owns that area, and in `CHARTS_ONLY` when a bare chart should not show it.
6. **Check every host**: `grep -rn '<DashboardContainer' src` and confirm each mount still shows what it should.

## Verify

```bash
pnpm exec tsc --noEmit -p tsconfig.json
pnpm exec jest src/pages/DashboardPage/DashboardContainer/controls
```

A control that compiles but is never read still renders. Grep for its id before calling the change done.
