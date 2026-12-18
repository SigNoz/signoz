import { DRILLDOWN_HINT } from 'lib/visualization/tooltip/hints';
import { type ReactNode, useCallback, useMemo, useRef } from 'react';
import type { DashboardtypesDistributionPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import Distribution from 'lib/visualization/charts/Distribution/Distribution';
import type { DistributionBarClick } from 'lib/visualization/charts/Distribution/types';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { useResizeObserver } from 'hooks/useDimensions';
import { getDistributionResults } from 'pages/DashboardPage/DashboardContainer/queryV5/v5ResponseData';

import NoData from '../../components/NoData/NoData';
import PanelStyles from '../../panel.module.scss';
import { PanelRendererProps } from '../../types/rendererProps';
import {
	resolveDecimalPrecision,
	resolveDistributionPercentiles,
	resolveDistributionYScale,
	resolveLegendPosition,
	resolveStackMode,
} from '../../utils/chartAppearance/resolvers';
import { resolveInteractionContext } from '../../interactions/resolveContext';
import { getBuilderQueries } from '../../utils/getBuilderQueries';
import { getPanelTimeRange } from '../../utils/getPanelTimeRange';

import { prepareDistributionData } from './prepareData';
import { useTooltipPinAnalytics } from '../../interactions/useTooltipPinAnalytics';

function DistributionPanelRenderer({
	panelId,
	panel,
	data,
	isFetching,
	refetch,
	interactions,
}: PanelRendererProps<'signoz/DistributionPanel'>): JSX.Element {
	const graphRef = useRef<HTMLDivElement>(null);
	const containerDimensions = useResizeObserver(graphRef);
	const isDarkMode = useIsDarkMode();

	const spec = useMemo<DashboardtypesDistributionPanelSpecDTO>(
		() => panel.spec.plugin.spec,
		[panel.spec.plugin.spec],
	);

	const { buckets, series, queryName } = useMemo(
		() =>
			prepareDistributionData({
				results: getDistributionResults(data.response),
				legendMap: data.legendMap ?? {},
			}),
		[data.response, data.legendMap],
	);

	const percentiles = useMemo(
		() => resolveDistributionPercentiles(spec.chartAppearance?.percentiles),
		[spec.chartAppearance?.percentiles],
	);

	const decimalPrecision = useMemo(
		() => resolveDecimalPrecision(spec.formatting?.decimalPrecision),
		[spec.formatting?.decimalPrecision],
	);

	const builderQueries = useMemo(
		() => getBuilderQueries(panel.spec.queries),
		[panel.spec.queries],
	);

	// A bar sums the whole range, so the context takes the fetched window.
	const resolveBarContext = useCallback(
		(click: DistributionBarClick) =>
			resolveInteractionContext({
				panelId,
				queryName,
				builderQueries,
				labels: click.series.groupLabels,
				timeRange: getPanelTimeRange(data.requestPayload),
				label: click.series.label,
				color: click.color,
			}),
		[panelId, queryName, builderQueries, data.requestPayload],
	);

	// A bar click docks the actions under the pinned tooltip; a group picked out of
	// Other, from that tooltip's rows, opens them in a menu instead.
	const tooltipActions = useMemo(
		() =>
			interactions &&
			((click: DistributionBarClick, dismiss: () => void): ReactNode => {
				const context = resolveBarContext(click);
				return context && interactions.renderActions(context, dismiss);
			}),
		[interactions, resolveBarContext],
	);
	const handleBarClick = useCallback(
		(click: DistributionBarClick): void => {
			const context = resolveBarContext(click);
			if (context) {
				interactions?.openMenu(context, click.coordinates);
			}
		},
		[interactions, resolveBarContext],
	);

	const hasBars = buckets.length > 0 && series.length > 0;

	const onTooltipPinChange = useTooltipPinAnalytics(panelId);

	return (
		<div
			ref={graphRef}
			data-testid="distribution-panel-renderer"
			className={PanelStyles.panelContainer}
		>
			{!hasBars && (
				<NoData isFetching={isFetching} onRetry={refetch} panel={panel} />
			)}
			{hasBars &&
				containerDimensions.width > 0 &&
				containerDimensions.height > 0 && (
					<Distribution
						key={panelId}
						id={panelId}
						buckets={buckets}
						series={series}
						xMin={spec.axes?.x?.min ?? undefined}
						xMax={spec.axes?.x?.max ?? undefined}
						yScale={resolveDistributionYScale(spec.axes?.y?.scale)}
						stack={resolveStackMode(spec.visualization?.stack)}
						xAxisUnit={spec.formatting?.unit}
						decimalPrecision={decimalPrecision}
						customColors={spec.legend?.customColors ?? undefined}
						percentiles={percentiles}
						canPinTooltip
						onTooltipPinChange={onTooltipPinChange}
						tooltipHint={interactions ? DRILLDOWN_HINT : undefined}
						tooltipActions={tooltipActions}
						onBarClick={interactions ? handleBarClick : undefined}
						legendPosition={resolveLegendPosition(spec.legend?.position)}
						isDarkMode={isDarkMode}
						width={containerDimensions.width}
						height={containerDimensions.height}
					/>
				)}
		</div>
	);
}

export default DistributionPanelRenderer;
