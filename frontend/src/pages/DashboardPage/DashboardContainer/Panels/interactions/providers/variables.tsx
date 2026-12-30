import { Braces, Plus, Settings, X } from '@signozhq/icons';
import logEvent from 'api/common/logEvent';
import { DashboardtypesDynamicVariableSignalDTO } from 'api/generated/services/sigNoz.schemas';
import { emptyVariableFormModel } from 'pages/DashboardPage/DashboardContainer/DashboardSettings/Variables/variableFormModel';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';

import { dynamicSignalFromQuerySignal } from '../../utils/drilldown/signal';
import type { Action, ActionEnvironment, ActionProvider } from '../types';

function variableAction(
	fieldName: string,
	fieldValue: string | number,
	env: ActionEnvironment,
	signal: DashboardtypesDynamicVariableSignalDTO,
): Action {
	const existing = env.variables.all.find(
		(variable) =>
			variable.type === 'DYNAMIC' && variable.dynamicAttribute === fieldName,
	);
	if (!existing) {
		return {
			id: `var-create:${fieldName}`,
			testId: `drilldown-var-create-${fieldName}`,
			label: (
				<>
					Create var <strong>${fieldName}</strong>:<strong>{fieldValue}</strong>
				</>
			),
			icon: <Plus size={16} />,
			state: env.variables.isEditable ? 'ready' : 'disabled',
			disabledReason: env.variables.isEditable
				? undefined
				: env.variables.editDisabledTooltip,
			run: (): void => {
				void logEvent(DashboardDetailEvents.DrilldownAction, {
					action: 'createVariable',
					dashboardId: env.dashboardId,
				});
				void env.variables
					.create(
						{
							...emptyVariableFormModel(),
							name: fieldName,
							description: `Created from panel drilldown (field: ${fieldName})`,
							type: 'DYNAMIC',
							multiSelect: true,
							dynamicAttribute: fieldName,
							dynamicSignal: signal,
						},
						// A multi-select variable's value is an array; the selector renders a scalar as empty.
						{ value: [fieldValue], allSelected: false },
					)
					.finally(env.close);
			},
		};
	}

	const current = env.variables.selection[existing.name]?.value;
	const isSame = Array.isArray(current)
		? current.length === 1 && current[0] === fieldValue
		: current === fieldValue;
	const cleared = existing.multiSelect ? [] : '';
	const assigned = existing.multiSelect ? [fieldValue] : fieldValue;
	return {
		id: `var-${isSame ? 'unset' : 'set'}:${fieldName}`,
		testId: `drilldown-var-${isSame ? 'unset' : 'set'}-${fieldName}`,
		label: isSame ? (
			<>
				Unset <strong>${fieldName}</strong>
			</>
		) : (
			<>
				Set <strong>${fieldName}</strong> to <strong>{fieldValue}</strong>
			</>
		),
		icon: isSame ? <X size={16} /> : <Settings size={16} />,
		run: (): void => {
			void logEvent(DashboardDetailEvents.DrilldownAction, {
				action: 'setVariable',
				dashboardId: env.dashboardId,
			});
			env.variables.setSelection(existing.name, {
				value: isSame ? cleared : assigned,
				allSelected: false,
			});
			env.close();
		},
	};
}

/**
 * Set, unset or create a dynamic variable from each group-by value on the clicked
 * point. Set and unset change this view's selection; create patches the dashboard.
 */
export const variablesProvider: ActionProvider = (context, env) => {
	const fields = context.filters.filter(
		(filter) =>
			filter.filterKey &&
			filter.filterValue !== undefined &&
			filter.filterValue !== '',
	);
	if (fields.length === 0) {
		return [];
	}
	const signal = dynamicSignalFromQuerySignal(context.signal);
	return [
		{
			id: 'dashboard-variables',
			testId: 'drilldown-dashboard-variables',
			label: 'Dashboard Variables',
			icon: <Braces size={16} />,
			children: fields.map(({ filterKey, filterValue }) =>
				variableAction(
					filterKey,
					// A variable holds a boolean as the text its options list.
					typeof filterValue === 'boolean' ? String(filterValue) : filterValue,
					env,
					signal,
				),
			),
		},
	];
};
