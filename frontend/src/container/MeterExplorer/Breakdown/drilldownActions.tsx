import { ChartArea } from '@signozhq/icons';
import logEvent from 'api/common/logEvent';
import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import { QueryParams } from 'constants/query';
import { initialQueriesMap } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';
import { EXPLORERS } from 'pages/DashboardPage/DashboardContainer/Panels/interactions/providers/explorers';
import type { ActionSource } from 'pages/DashboardPage/DashboardContainer/Panels/interactions/providers/types';
import type { Action } from 'pages/DashboardPage/DashboardContainer/Panels/interactions/types';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { buildExplorerNavigationUrl } from 'utils/buildExplorerNavigationUrl';

import { meteredSignalOf } from './meteredSignal';

const RECORDS = {
	[TelemetrytypesSignalDTO.logs]: {
		...EXPLORERS[TelemetrytypesSignalDTO.logs],
		id: 'view-ingested-logs',
		route: ROUTES.LOGS_EXPLORER,
	},
	[TelemetrytypesSignalDTO.traces]: {
		...EXPLORERS[TelemetrytypesSignalDTO.traces],
		id: 'view-ingested-spans',
		route: ROUTES.TRACES_EXPLORER,
	},
};

interface ExplorerTarget {
	event: string;
	route: string;
	query: Query;
	startTime: number;
	endTime: number;
}

/**
 * The last bar stops where the meter query did, at the window's last whole minute,
 * not a full step later. A clicked range is in seconds, the window in milliseconds.
 */
const endWithWindow = (
	{ startTime, endTime }: { startTime: number; endTime: number },
	windowEndMs: number,
): { startTime: number; endTime: number } => ({
	startTime,
	endTime: Math.min(endTime, Math.floor(windowEndMs / 60_000) * 60),
});

/** The metric in Meter Explorer over the dashboard's window, and the logs or spans it metered over the clicked one. */
const meterSource: ActionSource = {
	id: 'cost-meter',
	needsBuilderQuery: true,
	provide: (context, env) => {
		const open =
			({ event, route, query, startTime, endTime }: ExplorerTarget) =>
			(): void => {
				void logEvent(DashboardDetailEvents.DrilldownAction, { action: event });
				env.navigate(
					buildExplorerNavigationUrl(route, query, {
						[QueryParams.startTime]: startTime,
						[QueryParams.endTime]: endTime,
					}),
					true,
				);
				env.close();
			};
		const wholeWindow = {
			startTime: env.timeRange.startMs,
			endTime: env.timeRange.endMs,
		};
		const actions: Action[] = [
			{
				id: 'open-meter-explorer',
				testId: 'drilldown-open-meter-explorer',
				label: 'Open in Meter Explorer',
				icon: <ChartArea size={16} />,
				// The clicked hour alone would plot a single bar.
				run: open({
					event: 'openMeterExplorer',
					route: ROUTES.METER_EXPLORER,
					query: env.query,
					...wholeWindow,
				}),
			},
		];
		const signal = meteredSignalOf(env.query);
		if (signal) {
			const { id, label, event, route, icon } = RECORDS[signal];
			actions.push({
				id,
				testId: `drilldown-${id}`,
				label,
				icon,
				run: open({
					event,
					route,
					query: initialQueriesMap[signal],
					...(context.timeRange
						? endWithWindow(context.timeRange, env.timeRange.endMs)
						: wholeWindow),
				}),
			});
		}
		return actions;
	},
};

/** Cost meter panels have no group-by, no variables and no View, so none of the built-in sources fit. */
export const COST_METER_DRILLDOWN_ACTIONS: readonly ActionSource[] = [
	meterSource,
];
