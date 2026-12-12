import type { NamedValueDTO } from '@signozhq/noz-client';
import type { DashboardtypesVariableDTO } from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import { dtoToFormModel } from '../DashboardSettings/Variables/variableAdapters';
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
	/** The dashboard's variable definitions; a stored selection for a removed one is left out. */
	variables: DashboardtypesVariableDTO[] | undefined;
}

function toVariableValues(
	selection: VariableSelectionMap,
	variables: DashboardtypesVariableDTO[],
): NamedValueDTO[] {
	const names = new Set(
		variables.map((variable) => dtoToFormModel(variable).name),
	);
	return Object.entries(selection).flatMap(([name, { value, allSelected }]) => {
		if (!names.has(name)) {
			return [];
		}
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
	variables,
}: DashboardAssistantContext): void {
	const selection = useDashboardStore(selectVariableValues(dashboardId));

	useAssistantContext({
		root: isSystem
			? null
			: { kind: 'dashboard', resourceId: dashboardId, resourceName: title },
		state: () => ({
			variableValues: toVariableValues(selection, variables ?? []),
		}),
	});
}
