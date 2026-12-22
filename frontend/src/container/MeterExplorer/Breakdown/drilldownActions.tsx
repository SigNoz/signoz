import { ChartArea, DraftingCompass, ScrollText } from '@signozhq/icons';
import ROUTES from 'constants/routes';
import { QueryParams } from 'constants/query';
import createQueryParams from 'lib/createQueryParams';
import type {
	Action,
	ActionSource,
	InteractionContext,
} from 'pages/DashboardPage/DashboardContainer/Panels/interactions';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { meteredSignalOf } from './dashboard';

const RECORDS = {
	logs: {
		id: 'view-ingested-logs',
		label: 'View the logs',
		route: ROUTES.LOGS_EXPLORER,
		icon: <ScrollText size={16} />,
	},
	traces: {
		id: 'view-ingested-spans',
		label: 'View the spans',
		route: ROUTES.TRACES_EXPLORER,
		icon: <DraftingCompass size={16} />,
	},
};

function explorerUrl(
	route: string,
	timeRange: InteractionContext['timeRange'],
	query?: Query,
): string {
	return `${route}?${createQueryParams({
		...(query && {
			[QueryParams.compositeQuery]: encodeURIComponent(JSON.stringify(query)),
		}),
		...(timeRange && {
			[QueryParams.startTime]: timeRange.startTime.toString(),
			[QueryParams.endTime]: timeRange.endTime.toString(),
		}),
	})}`;
}

/** The clicked metric in Meter Explorer, and the logs or spans it metered, over the clicked window. */
const meterSource: ActionSource = {
	id: 'cost-meter',
	needsBuilderQuery: true,
	provide: (context, env) => {
		const open = (url: string) => (): void => {
			env.navigate(url, true);
			env.close();
		};
		const actions: Action[] = [
			{
				id: 'open-meter-explorer',
				testId: 'drilldown-open-meter-explorer',
				label: 'Open in Meter Explorer',
				icon: <ChartArea size={16} />,
				run: open(explorerUrl(ROUTES.METER_EXPLORER, context.timeRange, env.query)),
			},
		];
		const signal = meteredSignalOf(context.panelId);
		if (signal) {
			const { id, label, route, icon } = RECORDS[signal];
			actions.push({
				id,
				testId: `drilldown-${id}`,
				label,
				icon,
				run: open(explorerUrl(route, context.timeRange)),
			});
		}
		return actions;
	},
};

/** Cost meter panels have no group-by, no variables and no View, so none of the built-in actions fit. */
export const COST_METER_DRILLDOWN_ACTIONS: readonly ActionSource[] = [
	meterSource,
];
