import type {
	DashboardtypesDashboardSpecDTO,
	DashboardtypesPanelDTO,
	DashboardtypesVariableDTO,
	Querybuildertypesv5QueryRangeRequestDTOVariables,
} from 'api/generated/services/sigNoz.schemas';
import { dtoToFormModel } from 'pages/DashboardPage/DashboardContainer/DashboardSettings/Variables/variableAdapters';
import { buildVariablesPayload } from 'pages/DashboardPage/DashboardContainer/queryV5/buildVariablesPayload';
import type { VariableSelectionMap } from 'pages/DashboardPage/DashboardContainer/VariablesBar/selectionTypes';
import { knownVariableOptions } from 'pages/DashboardPage/DashboardContainer/VariablesBar/utils/knownVariableOptions';
import {
	reconcileWithOptions,
	resolveDefaultSelection,
} from 'pages/DashboardPage/DashboardContainer/VariablesBar/utils/resolveVariableSelection';

import type { NozChartSpec } from '../NozChart/types';

import type { SavedPanelCall } from './types';

/** Finds a panel as the tool does: by id, else by exact title in any case. */
function findPanel(
	{ panels }: DashboardtypesDashboardSpecDTO,
	idOrTitle: string,
): DashboardtypesPanelDTO | undefined {
	if (Object.hasOwn(panels, idOrTitle)) {
		return panels[idOrTitle];
	}
	const title = idOrTitle.trim().toLowerCase();
	return Object.values(panels).find(
		(panel) => panel.spec.display.name.trim().toLowerCase() === title,
	);
}

/** The values Noz passed, and the dashboard's saved defaults for the rest. */
function resolveVariables(
	variables: DashboardtypesVariableDTO[],
	passed: SavedPanelCall['input']['variables'],
): Querybuildertypesv5QueryRangeRequestDTOVariables {
	const definitions = variables.map(dtoToFormModel);
	const selection: VariableSelectionMap = {};
	definitions.forEach((definition) => {
		const value = passed?.[definition.name];
		if (value !== undefined) {
			selection[definition.name] = { value, allSelected: false };
			return;
		}
		const saved = resolveDefaultSelection(definition);
		selection[definition.name] =
			reconcileWithOptions(definition, saved, knownVariableOptions(definition)) ??
			saved;
	});
	return buildVariablesPayload(definitions, selection);
}

/** The chart of a saved panel, or null when the dashboard no longer has it. */
export function toChartSpec(
	id: string,
	{ input, window }: SavedPanelCall,
	dashboard: DashboardtypesDashboardSpecDTO,
): NozChartSpec | null {
	const panel = findPanel(dashboard, input.panel);
	return panel
		? {
				id,
				panel,
				window,
				variables: resolveVariables(dashboard.variables ?? [], input.variables),
			}
		: null;
}
