import type { NamedValueDTO } from '@signozhq/noz-client';
import {
	type DashboardtypesGettableDashboardV2DTO,
	DashboardtypesSourceDTO,
	type Querybuildertypesv5QueryRangeRequestDTOVariables,
} from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import { ALL_VALUES_SENTINEL } from '../queryV5/buildVariablesPayload';
import {
	selectResolvedVariables,
	selectVariableValues,
} from '../store/slices/variableSelectionSlice';
import { useDashboardStore } from '../store/useDashboardStore';
import type { VariableSelectionMap } from '../VariablesBar/selectionTypes';

function toVariableValues(
	resolved: Querybuildertypesv5QueryRangeRequestDTOVariables,
	selection: VariableSelectionMap,
): NamedValueDTO[] {
	return Object.entries(resolved).flatMap(([name, { value }]) => {
		if (value === undefined) {
			return [];
		}
		// Every ALL, not only dynamic ones: the full option list can pass the backend's 32-value cap.
		return [
			{ name, value: selection[name]?.allSelected ? ALL_VALUES_SENTINEL : value },
		];
	});
}

/** Adds the dashboard as the page root, and the variable values its panels run with. */
export function useDashboardAssistantContext(
	dashboard: DashboardtypesGettableDashboardV2DTO | undefined,
): void {
	const dashboardId = dashboard?.id ?? '';
	const resolved = useDashboardStore(selectResolvedVariables(dashboardId));
	const selection = useDashboardStore(selectVariableValues(dashboardId));

	useAssistantContext({
		// A built-in dashboard has no id the assistant can fetch; its page sends its own root.
		root:
			!dashboard || dashboard.source === DashboardtypesSourceDTO.system
				? null
				: {
						kind: 'dashboard',
						resourceId: dashboard.id,
						resourceName: dashboard.spec.display.name,
					},
		state: () => ({
			variableValues: toVariableValues(resolved, selection),
		}),
	});
}
