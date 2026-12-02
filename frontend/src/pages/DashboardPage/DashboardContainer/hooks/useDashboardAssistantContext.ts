import type { NamedValueDTO } from '@signozhq/noz-client';
import { useAssistantState } from 'container/AIAssistant/pageContext/hooks/useAssistantState';

import { selectVariableValues } from '../store/slices/variableSelectionSlice';
import { useDashboardStore } from '../store/useDashboardStore';
import type { VariableSelectionMap } from '../VariablesBar/selectionTypes';

// The V5 payload's ALL marker; the full option list can pass the backend's 32-value cap.
const ALL_VALUES = '__all__';

interface DashboardAssistantContext {
	dashboardId: string;
	/** Absent while the dashboard loads. */
	title?: string;
	/** A built-in dashboard has no id the assistant can fetch; its page sends its own root. */
	isSystem: boolean;
}

function toVariableValues(selection: VariableSelectionMap): NamedValueDTO[] {
	return Object.entries(selection).flatMap(([name, { value, allSelected }]) => {
		if (allSelected) {
			return [{ name, value: ALL_VALUES }];
		}
		return value === null || value === '' ? [] : [{ name, value }];
	});
}

/** Adds the dashboard as the page root, and the variable values the bar has selected. */
export function useDashboardAssistantContext({
	dashboardId,
	title,
	isSystem,
}: DashboardAssistantContext): void {
	const selection = useDashboardStore(selectVariableValues(dashboardId));

	useAssistantState(() => ({
		root: isSystem
			? undefined
			: { kind: 'dashboard', resourceId: dashboardId, resourceName: title },
		state: { variableValues: toVariableValues(selection) },
	}));
}
