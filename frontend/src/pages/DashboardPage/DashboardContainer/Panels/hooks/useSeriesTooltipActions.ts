import { type ReactNode, useMemo } from 'react';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type {
	PanelQueryData,
	PanelSeries,
} from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import { getExecStats } from 'pages/DashboardPage/DashboardContainer/queryV5/v5ResponseData';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import { resolveSeriesClickContext } from '../interactions/resolveContext';
import type { PanelInteractions } from '../interactions/types';

type SeriesTooltipActions = (
	click: ChartClickData,
	dismiss: () => void,
) => ReactNode;

interface UseSeriesTooltipActionsArgs {
	interactions: PanelInteractions | undefined;
	panelId: string;
	series: PanelSeries[];
	builderQueries: BuilderQuery[];
	response: PanelQueryData['response'];
}

/** The host's actions for the clicked series of a time-axis chart, docked under its pinned tooltip. */
export function useSeriesTooltipActions({
	interactions,
	panelId,
	series,
	builderQueries,
	response,
}: UseSeriesTooltipActionsArgs): SeriesTooltipActions | undefined {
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
