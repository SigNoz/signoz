---
paths:
  - "frontend/src/pages/DashboardPage/DashboardContainer/**"
---

# Dashboard controls

`DashboardContainer` is mounted by hosts other than the dashboard page (system dashboards, the cost meter). Each host picks what renders through `controls` ([`controls/types.ts`](../../frontend/src/pages/DashboardPage/DashboardContainer/controls/types.ts)); a read-only mount hides every writing control on top of that.

Anything the container renders that a host might not want is a control, and every control is wired in four places. The first two are type-checked; the last two are not, so check them on every change. The `add-dashboard-control` skill ([`frontend/.claude/skills/add-dashboard-control/SKILL.md`](../../frontend/.claude/skills/add-dashboard-control/SKILL.md)) walks through them.

- **Declare it** in `DashboardControls` under the group it renders in. A new group also extends `DashboardControlsInput`.
- **Default it** in `DEFAULT_CONTROLS` and say whether it writes the dashboard in `CONTROL_WRITES_DASHBOARD`. Both are exhaustive, so this fails to compile until done.
- **Read it where it renders**, with `useDashboardControl('group.item')` or `useDashboardControlGroup('group')`. A control nobody reads is a lie to the host: the thing still renders.
- **Revisit the presets** in `controls/presets.ts`; a control that belongs to the host page goes off in `EMBEDDED`.

Rules of thumb:

- A new field drawn from the dashboard JSON (a badge, a line in the title row, a toolbar item) needs a control before it ships, not after a host complains.
- Derive a control's dependents in `resolveControls`, never at the render site (Rename needs the title shown).
- Lock and permission state are not controls. They decide disabled + reason through `useDashboardEditContext`; controls decide shown or hidden.
