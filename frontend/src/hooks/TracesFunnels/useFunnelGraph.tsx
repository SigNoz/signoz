import { useCallback, useEffect, useMemo, useRef } from 'react';
import { FunnelStepGraphMetrics } from 'api/traceFunnels';
import ChangePercentagePill from 'components/ChangePercentagePill/ChangePercentagePill';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import uPlot from 'uplot';

import { buildFunnelGraphConfig } from './funnelGraph/config';
import { HoveredBar } from './funnelGraph/types';
import { getStepGraphData } from './funnelGraph/utils';

interface UseFunnelGraphProps {
	data: FunnelStepGraphMetrics | undefined;
	hoveredBar?: HoveredBar | null;
}

interface UseFunnelGraph {
	successSteps: number[];
	errorSteps: number[];
	totalSteps: number;
	config: UPlotConfigBuilder;
	chartData: uPlot.AlignedData;
	plotRef: (plot: uPlot | null) => void;
	renderLegendItem: (
		step: number,
		successSpans: number,
		errorSpans: number,
		prevTotalSpans: number,
		legendHoverHandlers?: {
			onTotalHover: () => void;
			onErrorHover: () => void;
			onLegendLeave: () => void;
		},
	) => JSX.Element;
}

function useFunnelGraph({
	data,
	hoveredBar,
}: UseFunnelGraphProps): UseFunnelGraph {
	const isDarkMode = useIsDarkMode();
	const plotInstanceRef = useRef<uPlot | null>(null);
	const hoveredBarRef = useRef<HoveredBar | null>(null);

	const getPercentageChange = useCallback(
		(current: number, previous: number): number => {
			if (previous === 0) {
				return 0;
			}
			return Math.abs(Math.round(((current - previous) / previous) * 100));
		},
		[],
	);

	const { successSteps, errorSteps, totalSteps } = useMemo(
		() => getStepGraphData(data),
		[data],
	);

	const config = useMemo(
		() =>
			buildFunnelGraphConfig({
				successSteps,
				errorSteps,
				totalSteps,
				isDarkMode,
				getHoveredBar: () => hoveredBarRef.current,
			}),
		[successSteps, errorSteps, totalSteps, isDarkMode],
	);

	const chartData = useMemo<uPlot.AlignedData>(
		() => [
			Array.from({ length: totalSteps }, (_, i) => i),
			successSteps,
			errorSteps,
		],
		[successSteps, errorSteps, totalSteps],
	);

	const plotRef = useCallback((plot: uPlot | null): void => {
		plotInstanceRef.current = plot;
	}, []);

	useEffect(() => {
		hoveredBarRef.current = hoveredBar ?? null;
		plotInstanceRef.current?.redraw(true, false);
	}, [hoveredBar]);

	const renderLegendItem = useCallback(
		(
			step: number,
			successSpans: number,
			errorSpans: number,
			prevTotalSpans: number,
			legendHoverHandlers?: {
				onTotalHover: () => void;
				onErrorHover: () => void;
				onLegendLeave: () => void;
			},
		): JSX.Element => {
			const totalSpans = successSpans + errorSpans;

			return (
				<div key={step} className="funnel-graph__legend-column">
					<div
						className="legend-item"
						onMouseEnter={legendHoverHandlers?.onTotalHover}
						onMouseLeave={legendHoverHandlers?.onLegendLeave}
					>
						<div className="legend-item__left">
							<span className="legend-item__dot legend-item--total" />
							<span className="legend-item__label">Total spans</span>
						</div>
						<div className="legend-item__right">
							<span className="legend-item__value">{totalSpans}</span>
							{step > 1 && (
								<ChangePercentagePill
									direction={totalSpans < prevTotalSpans ? -1 : 1}
									percentage={getPercentageChange(totalSpans, prevTotalSpans)}
								/>
							)}
						</div>
					</div>
					<div
						className="legend-item"
						onMouseEnter={legendHoverHandlers?.onErrorHover}
						onMouseLeave={legendHoverHandlers?.onLegendLeave}
					>
						<div className="legend-item__left">
							<span className="legend-item__dot legend-item--error" />
							<span className="legend-item__label">Error spans</span>
						</div>
						<div className="legend-item__right">
							<span className="legend-item__value">{errorSpans}</span>
						</div>
					</div>
				</div>
			);
		},
		[getPercentageChange],
	);

	return {
		successSteps,
		errorSteps,
		totalSteps,
		config,
		chartData,
		plotRef,
		renderLegendItem,
	};
}

export default useFunnelGraph;
