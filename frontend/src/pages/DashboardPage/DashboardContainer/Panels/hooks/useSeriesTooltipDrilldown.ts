import { useCallback } from 'react';
import type { ReactNode } from 'react';
import type { IRenderTooltipActionsArgs } from 'lib/uPlotV2/components/types';
import type {
	PanelQueryData,
	PanelSeries,
} from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import { getExecStats } from 'pages/DashboardPage/DashboardContainer/queryV5/v5ResponseData';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import type { TooltipDrilldownRendererProps } from '../types/rendererProps';
import { stepClickTimeRange } from '../utils/drilldown/chartClickTimeRange';
import { resolveSeriesContext } from '../utils/drilldown/enrichChartClick';

interface UseSeriesTooltipDrilldownArgs {
	tooltipDrilldown: TooltipDrilldownRendererProps | undefined;
	/** Flattened series in uPlot order (see `prepareAlignedData`). */
	series: PanelSeries[];
	builderQueries: BuilderQuery[];
	response: PanelQueryData['response'];
}

export interface SeriesTooltipDrilldownProps {
	/** A click docks the tooltip: its list gets a filter and its rows move the focus. */
	shouldPinOnClick: () => boolean;
	/** The drilldown actions for the active series; absent when drilldown is off. */
	renderTooltipActions?: (args: IRenderTooltipActionsArgs) => ReactNode;
}

const dockOnClick = (): boolean => true;

/**
 * Chart props that dock the tooltip on click and, with drilldown on, put its actions
 * inside: the active series' context, with the clicked bucket ±step as the window.
 */
export function useSeriesTooltipDrilldown({
	tooltipDrilldown,
	series,
	builderQueries,
	response,
}: UseSeriesTooltipDrilldownArgs): SeriesTooltipDrilldownProps {
	const renderTooltipActions = useCallback(
		(args: IRenderTooltipActionsArgs): ReactNode => {
			if (!tooltipDrilldown) {
				return null;
			}
			const base =
				args.seriesIndex == null
					? null
					: resolveSeriesContext({
							seriesIndex: args.seriesIndex,
							seriesLabel: args.seriesLabel,
							seriesColor: args.seriesColor,
							series,
							builderQueries,
						});
			const context =
				base && args.xValue != null
					? {
							...base,
							timeRange: stepClickTimeRange({
								clickedDataTimestamp: args.xValue,
								queryName: base.queryName,
								builderQueries,
								stepInterval: getExecStats(response)?.stepIntervals?.[base.queryName],
							}),
						}
					: base;
			return tooltipDrilldown.renderActions({ ...args, context });
		},
		[tooltipDrilldown, series, builderQueries, response],
	);

	return {
		shouldPinOnClick: dockOnClick,
		renderTooltipActions: tooltipDrilldown ? renderTooltipActions : undefined,
	};
}
