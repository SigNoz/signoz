import { type ReactNode, useCallback, useMemo } from 'react';
import type { DashboardtypesPieChartPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import Pie from 'lib/visualization/charts/Pie/Pie';
import type { PieSlice } from 'lib/visualization/charts/types';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { prepareScalarTables } from 'pages/DashboardPage/DashboardContainer/queryV5/prepareScalarTables';
import { getScalarResults } from 'pages/DashboardPage/DashboardContainer/queryV5/v5ResponseData';

import NoData from '../../components/NoData/NoData';
import PanelStyles from '../../panel.module.scss';
import { PanelRendererProps } from '../../types/rendererProps';
import {
	resolveDecimalPrecision,
	resolveLegendPosition,
} from '../../utils/chartAppearance/resolvers';
import { resolveInteractionContext } from '../../interactions/resolveContext';
import { getBuilderQueries } from '../../utils/getBuilderQueries';
import { getPanelTimeRange } from '../../utils/getPanelTimeRange';

import { preparePieData } from './prepareData';

function PiePanelRenderer({
	panelId,
	panel,
	data,
	isFetching,
	refetch,
	interactions,
}: PanelRendererProps<'signoz/PieChartPanel'>): JSX.Element {
	const isDarkMode = useIsDarkMode();

	const spec = useMemo<DashboardtypesPieChartPanelSpecDTO>(
		() => panel.spec.plugin.spec,
		[panel.spec.plugin.spec],
	);

	const builderQueries = useMemo(
		() => getBuilderQueries(panel.spec.queries || []),
		[panel.spec.queries],
	);

	const slices = useMemo(
		() =>
			preparePieData({
				tables: prepareScalarTables({
					results: getScalarResults(data.response),
					legendMap: data.legendMap ?? {},
					requestPayload: data.requestPayload,
				}),
				customColors: spec.legend?.customColors,
				isDarkMode,
			}),
		[
			data.response,
			data.legendMap,
			data.requestPayload,
			spec.legend?.customColors,
			isDarkMode,
		],
	);

	const decimalPrecision = useMemo(
		() => resolveDecimalPrecision(spec.formatting?.decimalPrecision),
		[spec.formatting?.decimalPrecision],
	);

	const legendPosition = useMemo(
		() => resolveLegendPosition(spec.legend?.position),
		[spec.legend?.position],
	);

	const resolveSliceContext = useCallback(
		(slice: PieSlice) =>
			resolveInteractionContext({
				panelId,
				queryName: slice.queryName,
				builderQueries,
				labels: slice.labels,
				timeRange: getPanelTimeRange(data.requestPayload),
				label: slice.label,
				color: slice.color,
			}),
		[panelId, builderQueries, data.requestPayload],
	);

	// A slice with no actions, such as a formula's, takes no click.
	const hasActions = useCallback(
		(slice: PieSlice): boolean => {
			const context = resolveSliceContext(slice);
			return !!context && !!interactions?.hasActions(context);
		},
		[interactions, resolveSliceContext],
	);
	const hasSliceActions = useMemo(
		() => slices.some(hasActions),
		[slices, hasActions],
	);
	// A slice click docks the actions under the pinned tooltip; a member picked out of
	// Other, from that tooltip's rows, opens them in a menu instead.
	const tooltipActions = useMemo(
		() =>
			hasSliceActions
				? (slice: PieSlice, dismiss: () => void): ReactNode => {
						const context = resolveSliceContext(slice);
						return context && interactions?.renderActions(context, dismiss);
					}
				: undefined,
		[hasSliceActions, interactions, resolveSliceContext],
	);
	const handleMemberClick = useCallback(
		(slice: PieSlice, coordinates: { x: number; y: number }): void => {
			const context = resolveSliceContext(slice);
			if (context && hasActions(slice)) {
				interactions?.openMenu(context, coordinates);
			}
		},
		[interactions, hasActions, resolveSliceContext],
	);

	return (
		<div data-testid="pie-panel-renderer" className={PanelStyles.panelContainer}>
			{slices.length === 0 ? (
				<NoData isFetching={isFetching} onRetry={refetch} panel={panel} />
			) : (
				<Pie
					data={slices}
					yAxisUnit={spec.formatting?.unit}
					decimalPrecision={decimalPrecision}
					isDarkMode={isDarkMode}
					position={legendPosition}
					id={panelId}
					onSliceClick={hasSliceActions ? handleMemberClick : undefined}
					hasActions={hasActions}
					tooltipActions={tooltipActions}
					data-testid="pie-chart"
				/>
			)}
		</div>
	);
}

export default PiePanelRenderer;
