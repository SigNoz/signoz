import { useCallback, useRef } from 'react';
import ChartWrapper from 'lib/visualization/charts/ChartWrapper/ChartWrapper';
import { isHit } from 'lib/uPlotV2/interaction/isHit';
import { TooltipRenderArgs } from 'lib/uPlotV2/components/types';
import ScatterTooltip, {
	type ScatterTooltipProps,
} from 'lib/visualization/tooltip/scatter/ScatterTooltip';
import { getSeriesStroke } from 'lib/uPlotV2/plugins/ScatterPlugin/scatterPlugin';
import {
	ScatterHitKind,
	type ScatterPointHit,
} from 'lib/uPlotV2/plugins/ScatterPlugin/types';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type {
	ScatterChartProps,
	ScatterPointClick,
} from 'lib/visualization/charts/types';
import uPlot from 'uplot';

// Faceted uPlot can't mount without series; empty aligned data shows no-data instead.
const EMPTY_ALIGNED_DATA: uPlot.AlignedData = [[]];

export default function Scatter(props: ScatterChartProps): JSX.Element {
	const {
		children,
		customTooltip,
		channels,
		resolvePointGroupValues,
		tooltipActions,
		onPointClick,
		plotRef,
		...rest
	} = props;

	const plotInstanceRef = useRef<uPlot | null>(null);

	const handlePlotRef = useCallback(
		(plot: uPlot | null): void => {
			plotInstanceRef.current = plot;
			plotRef?.(plot);
		},
		[plotRef],
	);

	// The dot a click landed on; null off a dot.
	const toPointClick = useCallback(
		(click: ChartClickData): ScatterPointClick | null => {
			const plot = plotInstanceRef.current;
			if (!plot || !isHit<ScatterPointHit>(click.hit, ScatterHitKind.Point)) {
				return null;
			}
			const point = click.hit.data;
			return {
				...point,
				color: getSeriesStroke(plot, point.seriesIndex),
				coordinates: { x: click.absoluteMouseX, y: click.absoluteMouseY },
			};
		},
		[],
	);

	const handleClick = useCallback(
		(click: ChartClickData): void => {
			const point = toPointClick(click);
			if (point) {
				onPointClick?.(point);
			}
		},
		[onPointClick, toPointClick],
	);

	const renderTooltip = useCallback(
		(args: TooltipRenderArgs): React.ReactNode => {
			if (customTooltip) {
				return customTooltip(args);
			}
			const tooltipProps: ScatterTooltipProps = {
				...args,
				channels,
				resolvePointGroupValues,
				decimalPrecision: rest.decimalPrecision,
				canPin: rest.canPinTooltip,
				hint: rest.tooltipHint,
			};
			const pinned = args.pinnedClick && toPointClick(args.pinnedClick);
			return (
				<ScatterTooltip
					{...tooltipProps}
					actions={
						pinned && tooltipActions
							? tooltipActions(pinned, args.dismiss)
							: undefined
					}
				/>
			);
		},
		[
			customTooltip,
			tooltipActions,
			toPointClick,
			channels,
			resolvePointGroupValues,
			rest.decimalPrecision,
			rest.canPinTooltip,
			rest.tooltipHint,
		],
	);

	const hasSeries = rest.data.length > 1;

	return (
		<ChartWrapper
			{...rest}
			data={hasSeries ? rest.data : EMPTY_ALIGNED_DATA}
			plotRef={handlePlotRef}
			onClick={onPointClick ? handleClick : rest.onClick}
			customTooltip={renderTooltip}
		>
			{children}
		</ChartWrapper>
	);
}
