import {
	MutableRefObject,
	useCallback,
	useLayoutEffect,
	useMemo,
	useRef,
} from 'react';
import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import { StackMode } from 'lib/uPlotV2/config/types';
import { has } from 'lodash-es';
import uPlot from 'uplot';

import { stackSeries } from 'lib/visualization/charts/utils/stackSeriesUtils';

/** The scale the percent stack and its axis special cases apply to. */
const PRIMARY_SCALE_KEY = 'y';

/** Returns true if the series at the given index is hidden (e.g. via legend toggle). */
function isSeriesHidden(plot: uPlot, seriesIndex: number): boolean {
	return !plot.series[seriesIndex]?.show;
}

/**
 * Hidden series never stack. A percent stack normalises the primary axis only:
 * a share of another axis's total would be drawn against the wrong 0–100.
 */
function omitFromStack(
	stack: StackMode,
	groupOf: (seriesIndex: number) => string,
	isHidden: (seriesIndex: number) => boolean,
): (seriesIndex: number) => boolean {
	return (seriesIndex: number): boolean =>
		isHidden(seriesIndex) ||
		(stack === StackMode.Percent && groupOf(seriesIndex) !== PRIMARY_SCALE_KEY);
}

function canApplyStacking(
	unstackedData: uPlot.AlignedData | null,
	plot: uPlot,
	isUpdating: boolean,
): boolean {
	return (
		!isUpdating &&
		!!unstackedData &&
		!!plot.data &&
		unstackedData[0]?.length === plot.data[0]?.length
	);
}

function setupStackingHooks(
	config: UPlotConfigBuilder,
	updateStacksInChart: (plot: uPlot) => void,
	isUpdatingRef: MutableRefObject<boolean>,
): () => void {
	const onDataChange = (plot: uPlot): void => {
		if (!isUpdatingRef.current) {
			updateStacksInChart(plot);
		}
	};

	const onSeriesVisibilityChange = (
		plot: uPlot,
		_seriesIdx: number | null,
		opts: uPlot.Series,
	): void => {
		// uPlot fires setSeries for hover focus too; only visibility changes restack.
		if (!has(opts, 'focus')) {
			updateStacksInChart(plot);
		}
	};

	const removeSetDataHook = config.addHook('setData', onDataChange);
	const removeSetSeriesHook = config.addHook(
		'setSeries',
		onSeriesVisibilityChange,
	);

	return (): void => {
		removeSetDataHook?.();
		removeSetSeriesHook?.();
	};
}

export interface UseChartStackingParams {
	data: uPlot.AlignedData;
	config: UPlotConfigBuilder | null;
}

/**
 * Stacks a chart's data for the mode declared on its config, and re-stacks on data or
 * visibility changes. The pre-stack values live in a ref because the uPlot hooks that
 * read them run outside React's render cycle.
 */
export function useChartStacking({
	data,
	config,
}: UseChartStackingParams): uPlot.AlignedData {
	const stack = config?.getStackMode() ?? StackMode.None;
	const unstackedDataRef = useRef<uPlot.AlignedData | null>(null);
	unstackedDataRef.current = stack === 'none' ? null : data;

	// Guards the re-entrant setData below, which would otherwise re-trigger our own hook.
	const isUpdatingChartRef = useRef(false);

	// Series stack only with series on their own Y axis.
	const groupOf = useCallback(
		(seriesIndex: number): string =>
			config?.series[seriesIndex - 1]?.props.scaleKey ?? PRIMARY_SCALE_KEY,
		[config],
	);

	const chartData = useMemo((): uPlot.AlignedData => {
		if (stack === StackMode.None || !data || data.length < 2) {
			return data;
		}
		return stackSeries(
			data,
			omitFromStack(stack, groupOf, () => false),
			stack,
			groupOf,
		).data;
	}, [data, stack, groupOf]);

	const updateStacksInChart = useCallback(
		(plot: uPlot): void => {
			const unstacked = unstackedDataRef.current;
			if (
				!unstacked ||
				!canApplyStacking(unstacked, plot, isUpdatingChartRef.current)
			) {
				return;
			}

			const { data: stacked, bands } = stackSeries(
				unstacked,
				omitFromStack(stack, groupOf, (idx) => isSeriesHidden(plot, idx)),
				stack,
				groupOf,
			);

			plot.delBand(null);
			bands.forEach((band: uPlot.Band) => plot.addBand(band));

			isUpdatingChartRef.current = true;
			plot.setData(stacked);
			isUpdatingChartRef.current = false;
		},
		[stack, groupOf],
	);

	useLayoutEffect(() => {
		if (stack === StackMode.None || !config) {
			return undefined;
		}
		return setupStackingHooks(config, updateStacksInChart, isUpdatingChartRef);
	}, [stack, config, updateStacksInChart]);

	return chartData;
}
