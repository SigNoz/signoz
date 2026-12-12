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

const PRIMARY_SCALE_KEY = 'y';

/** Returns true if the series at the given index is hidden (e.g. via legend toggle). */
function isSeriesHidden(plot: uPlot, seriesIndex: number): boolean {
	return !plot.series[seriesIndex]?.show;
}

const neverHidden = (): boolean => false;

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
 * Stacks a chart's data for the modes declared on its config, one per Y axis, and
 * re-stacks on data or visibility changes. The pre-stack values live in a ref because
 * the uPlot hooks that read them run outside React's render cycle.
 */
export function useChartStacking({
	data,
	config,
}: UseChartStackingParams): uPlot.AlignedData {
	const stackModes = config?.getStackModes() ?? {};
	// Mutated on the config during render, so a primitive signature drives the memos.
	const stackSignature = Object.entries(stackModes)
		.map(([scaleKey, mode]) => `${scaleKey}=${mode}`)
		.join(',');
	const isStacked = Object.values(stackModes).some(
		(mode) => mode !== StackMode.None,
	);
	const unstackedDataRef = useRef<uPlot.AlignedData | null>(null);
	unstackedDataRef.current = isStacked ? data : null;

	// Guards the re-entrant setData below, which would otherwise re-trigger our own hook.
	const isUpdatingChartRef = useRef(false);

	// Series stack only with series on their own Y axis.
	const groupOf = useCallback(
		(seriesIndex: number): string =>
			config?.series[seriesIndex - 1]?.props.scaleKey ?? PRIMARY_SCALE_KEY,
		[config],
	);

	const modeOf = useMemo(() => {
		const modes = Object.fromEntries(
			stackSignature
				.split(',')
				.filter(Boolean)
				.map((entry) => entry.split('=') as [string, StackMode]),
		);
		return (seriesIndex: number): StackMode =>
			modes[groupOf(seriesIndex)] ?? StackMode.None;
	}, [stackSignature, groupOf]);

	const chartData = useMemo((): uPlot.AlignedData => {
		if (!isStacked || !data || data.length < 2) {
			return data;
		}
		return stackSeries(data, neverHidden, modeOf, groupOf).data;
	}, [data, isStacked, modeOf, groupOf]);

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
				(idx) => isSeriesHidden(plot, idx),
				modeOf,
				groupOf,
			);

			plot.delBand(null);
			bands.forEach((band: uPlot.Band) => plot.addBand(band));

			isUpdatingChartRef.current = true;
			plot.setData(stacked);
			isUpdatingChartRef.current = false;
		},
		[modeOf, groupOf],
	);

	useLayoutEffect(() => {
		if (!isStacked || !config) {
			return undefined;
		}
		return setupStackingHooks(config, updateStacksInChart, isUpdatingChartRef);
	}, [isStacked, config, updateStacksInChart]);

	return chartData;
}
