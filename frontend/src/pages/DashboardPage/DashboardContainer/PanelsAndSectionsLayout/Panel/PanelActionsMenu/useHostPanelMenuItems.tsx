import { useMemo } from 'react';
// eslint-disable-next-line no-restricted-imports -- global time still lives in redux
import { useSelector } from 'react-redux';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import type { AuthZDropdownItemType } from 'lib/authz/components/AuthZDropdown/types';
import { blockedBy } from 'lib/authz/components/AuthZDropdown/utils';
import { foldAISlot } from 'lib/query/builderSlot';
import { toPanelType } from 'pages/DashboardPage/DashboardContainer/Panels/types/panelKind';
import { fromPerses } from 'pages/DashboardPage/DashboardContainer/queryV5/persesQueryAdapters';
import { useDashboardStore } from 'pages/DashboardPage/DashboardContainer/store/useDashboardStore';
import type { AppState } from 'store/reducers';
import type { GlobalReducer } from 'types/reducer/globalTime';

/** The host's ⋮ menu items for a panel, as dropdown rows; none without `panelMenuActions`. */
export function useHostPanelMenuItems(
	panelId: string,
	panel: DashboardtypesPanelDTO,
): AuthZDropdownItemType[] {
	const panelMenuActions = useDashboardStore((s) => s.panelMenuActions);
	const { safeNavigate } = useSafeNavigate();
	const { minTime, maxTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	return useMemo(() => {
		if (!panelMenuActions) {
			return [];
		}
		const panelType = toPanelType(panel.spec.plugin.kind);
		return panelMenuActions({
			panelId,
			panel,
			query: foldAISlot(fromPerses(panel.spec.queries, panelType)),
			timeRange: {
				startMs: Math.floor(minTime / 1e6),
				endMs: Math.floor(maxTime / 1e6),
			},
			navigate: (url, newTab): void => safeNavigate(url, { newTab }),
		}).map((action): AuthZDropdownItemType => ({
			type: 'item',
			value: `host-${action.id}`,
			label: action.label,
			prefix: action.icon,
			testId: action.testId,
			...blockedBy(action.disabledReason ?? ''),
			onClick: action.run,
		}));
	}, [panelMenuActions, panelId, panel, minTime, maxTime, safeNavigate]);
}
