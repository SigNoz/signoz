import { type ReactNode, useMemo } from 'react';
import { getExecStats } from 'pages/DashboardPage/DashboardContainer/queryV5/v5ResponseData';

import { resolveSeriesClickContext } from '../interactions/resolveContext';
import type {
	UseSeriesTooltipActionsArgs,
	UseSeriesTooltipActionsReturn,
} from '../interactions/types';

/** The host's actions for the clicked series of a time-axis chart, docked under its pinned tooltip. */
export function useSeriesTooltipActions({
	interactions,
	panelId,
	series,
	builderQueries,
	response,
}: UseSeriesTooltipActionsArgs): UseSeriesTooltipActionsReturn {
	return useMemo(
		() =>
			interactions &&
			((click, dismiss): ReactNode => {
				const context = resolveSeriesClickContext({
					panelId,
					click,
					series,
					builderQueries,
					stepIntervals: getExecStats(response)?.stepIntervals,
				});
				return context && interactions.renderActions(context, dismiss);
			}),
		[interactions, panelId, series, builderQueries, response],
	);
}
