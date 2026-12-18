import logEvent from 'api/common/logEvent';
import {
	addFilterToQuery,
	getBaseMeta,
	getOperatorsByDataType,
	isNumberDataType,
} from 'container/QueryTable/Drilldown/drilldownUtils';
import { SUPPORTED_OPERATORS } from 'container/QueryTable/Drilldown/menuOptions';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';

import type { ActionProvider } from '../types';

/**
 * A table group cell: `key <op> value`, one action per operator the key's type
 * takes, opening the refined query in the View modal.
 */
export const filterProvider: ActionProvider = (context, env) => {
	const { cell } = context;
	if (cell?.kind !== 'group') {
		return [];
	}
	const baseMeta = getBaseMeta(env.query, cell.key);
	const value =
		baseMeta && isNumberDataType(baseMeta.dataType) && cell.value !== ''
			? Number(cell.value)
			: cell.value;
	return getOperatorsByDataType(baseMeta?.dataType)
		.filter((operator) => operator in SUPPORTED_OPERATORS)
		.map((operator) => {
			const supported =
				SUPPORTED_OPERATORS[operator as keyof typeof SUPPORTED_OPERATORS];
			return {
				id: `filter:${operator}`,
				testId: `drilldown-filter-${operator}`,
				label: supported.label,
				icon: supported.icon,
				run: (): void => {
					void logEvent(DashboardDetailEvents.DrilldownAction, {
						action: 'filterByValue',
						panelType: env.panelType,
					});
					env.openView(
						context.panelId,
						addFilterToQuery(env.query, [
							{ filterKey: cell.key, filterValue: value, operator: supported.value },
						]),
						env.panelType,
					);
					env.close();
				},
			};
		});
};
