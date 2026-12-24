import { ChartBar } from '@signozhq/icons';
import logEvent from 'api/common/logEvent';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { getQueryData } from 'container/QueryTable/Drilldown/drilldownUtils';
import {
	getBreakoutPanelType,
	getBreakoutQuery,
} from 'container/QueryTable/Drilldown/tableDrilldownUtils';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';

import type { ActionProvider } from '../types';

/** Regroups the clicked query by a picked attribute and opens the result in the View modal. */
export const breakoutProvider: ActionProvider = (context, env) => {
	const queryData = getQueryData(env.query, context.queryName);
	if (!queryData) {
		return [];
	}
	return [
		{
			id: 'breakout',
			testId: 'drilldown-breakout',
			label: 'Breakout by ..',
			icon: <ChartBar size={16} />,
			breakout: {
				queryData,
				onPick: (groupBy): void => {
					void logEvent(DashboardDetailEvents.DrilldownAction, {
						action: 'breakout',
						panelType: env.panelType,
					});
					const aggregate = {
						queryName: context.queryName,
						filters: context.filters,
						timeRange: context.timeRange,
					};
					const query = getBreakoutQuery(
						env.query,
						aggregate,
						groupBy,
						context.filters,
					);
					// A regrouped query no longer joins the scatter's others, nor places a
					// geo map's rows; show it as a table.
					const panelType =
						env.panelType === PANEL_TYPES.SCATTER ||
						env.panelType === PANEL_TYPES.GEO_MAP
							? PANEL_TYPES.TABLE
							: getBreakoutPanelType(env.panelType);
					env.openView(context.panelId, query, panelType);
					env.close();
				},
			},
		},
	];
};
