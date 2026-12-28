import {
	DashboardtypesAxisSideDTO as AxisSide,
	DashboardtypesLineStyleDTO as LineStyle,
	DashboardtypesStackModeDTO as StackMode,
} from 'api/generated/services/sigNoz.schemas';
import { AXIS_SIDE } from 'lib/uPlotV2/constants';
import { expect, waitFor, within } from 'storybook/test';
import type uPlot from 'uplot';

import { secondaryScaleKey } from '../../../DashboardContainer/Panels/utils/axes/resolveAxes';
import {
	CHART_THRESHOLD_VALUE,
	SECONDARY_AXES,
	SECONDARY_THRESHOLD_VALUE,
	THRESHOLD_COLOR,
} from '../__story_mockdata__/constants';
import {
	latencyPoints,
	panelRequests,
	serviceIndex,
} from '../__story_mockdata__/panelResponses';
import type { PanelArgs } from '../__story_mockdata__/types';

import { PANEL_LOAD, type PanelPlayArgs } from './args';
import { lineCoverage, waitForPlot } from './plot';

const isStacked = ({ kind, stack }: PanelArgs): boolean =>
	(kind === 'Area' || kind === 'Bar') && stack !== StackMode.none;

const isPercent = ({ kind, stack }: PanelArgs): boolean =>
	kind === 'Area' && stack === StackMode.percent;

/** Time Series and Area carry `chartAppearance`; Bar draws with its defaults. */
const hasLineAppearance = ({ kind }: PanelArgs): boolean =>
	kind === 'TimeSeries' || kind === 'Area';

/** Keyed by the value both side enums share. */
const UPLOT_SIDE: Record<`${AxisSide}`, number> = {
	[AxisSide.left]: AXIS_SIDE.Left,
	[AxisSide.right]: AXIS_SIDE.Right,
};

/** One axis per declared secondary axis, on its side, with its series and log scale. */
const expectAxes = async (plot: uPlot, args: PanelPlayArgs): Promise<void> => {
	const secondary = SECONDARY_AXES.slice(0, args.secondaryAxes);
	await expect(plot.axes.map((axis) => [axis.scale, axis.side])).toStrictEqual([
		['x', 2],
		['y', UPLOT_SIDE[args.primarySide]],
		...secondary.map((axis) => [
			secondaryScaleKey(axis.id),
			UPLOT_SIDE[axis.side],
		]),
	]);
	// The renderer orders series by mean, so a secondary series can land anywhere.
	await expect(
		plot.series
			.slice(1)
			.map((series) => series.scale)
			.sort((a, b) => String(a).localeCompare(String(b))),
	).toStrictEqual(
		[
			...Array.from({ length: args.series }, () => 'y'),
			...secondary.map((axis) => secondaryScaleKey(axis.id)),
		].sort((a, b) => String(a).localeCompare(String(b))),
	);
	if (secondary.length > 0) {
		await expect(plot.scales[secondaryScaleKey(SECONDARY_AXES[0].id)].distr).toBe(
			args.secondaryLog ? 3 : 1,
		);
	}
};

const nullCount = (plot: uPlot): number =>
	plot.data
		.slice(1)
		.reduce(
			(count, values) =>
				count + (values as unknown[]).filter((value) => value === null).length,
			0,
		);

/** Line style, points and gap handling, read off the live series. */
const expectLineAppearance = async (
	plot: uPlot,
	args: PanelPlayArgs,
): Promise<void> => {
	const series = plot.series.slice(1);
	const appearance = hasLineAppearance(args);
	const dashed = appearance && args.lineStyle === LineStyle.dashed;
	const breaks = appearance && args.spanGaps === 'break-10m';

	for (const [index, line] of series.entries()) {
		await expect((line.dash ?? []).length > 0).toBe(dashed);
		if (appearance) {
			// A predicate, built so it can also show the isolated points a gap leaves
			// behind; uPlot only ever calls it with the plot and the series index.
			const show = line.points?.show as
				| boolean
				| ((u: uPlot, seriesIndex: number) => boolean)
				| undefined;
			await expect(typeof show === 'function' ? show(plot, index + 1) : show).toBe(
				args.showPoints,
			);
		}
		// A numeric threshold is applied in data-prep, so uPlot's own bridging is off.
		await expect(line.spanGaps).toBe(!breaks);
	}

	// The break is a null inserted into the gap; bridging leaves none.
	await expect(nullCount(plot) > 0).toBe(breaks && args.gaps === 'hole');
};

/**
 * Every series' plotted share against its raw value over the column total. A
 * percent stack plots running totals from the last series up, so a series' own
 * share is its value minus the one below it.
 */
const expectPercentShares = async (
	plot: uPlot,
	args: PanelPlayArgs,
): Promise<void> => {
	const request = panelRequests().at(-1);
	if (!request) {
		throw new Error('the panel sent no query_range');
	}
	// Only the primary axis's series share in the 100; the others keep their raw values.
	const primaryIndexes = plot.series
		.map((series, index) => (index > 0 && series.scale === 'y' ? index : 0))
		.filter((index) => index > 0);
	const raw = primaryIndexes.map((seriesIndex) => {
		const index = serviceIndex(String(plot.series[seriesIndex].label));
		return new Map(
			latencyPoints(request.window, index, args.gaps).map((point) => [
				Math.round(point.timestamp / 1000),
				point.value,
			]),
		);
	});
	const plotted = plot.data as (number | null)[][];

	let checked = 0;
	for (const [column, x] of (plot.data[0] as number[]).entries()) {
		const values = raw
			.map((byTime) => byTime.get(Math.round(x)))
			.filter((value): value is number => value !== undefined);
		if (values.length < raw.length) {
			continue;
		}
		const total = values.reduce((sum, value) => sum + value, 0);
		for (const [position, seriesIndex] of primaryIndexes.entries()) {
			const belowIndex = primaryIndexes[position + 1];
			const below = belowIndex ? (plotted[belowIndex][column] ?? 0) : 0;
			const share = (plotted[seriesIndex][column] ?? 0) - below;
			await expect(share).toBeCloseTo((values[position] / total) * 100, 3);
		}
		checked += 1;
	}
	await expect(checked).toBeGreaterThan(0);
};

export const expectLineChart = async (
	root: HTMLElement,
	args: PanelPlayArgs,
): Promise<void> => {
	const plot = await waitForPlot(root, args.series + args.secondaryAxes);

	// Set from options at construction; uPlot's typings leave it off the instance.
	// A secondary axis holds one series, so only the primary axis's stack has bands.
	const { bands } = plot as uPlot & { bands?: uPlot.Band[] };
	await expect(bands?.length ?? 0).toBe(isStacked(args) ? args.series - 1 : 0);
	// A percent stack replaces the y scale with its own 0–100 one.
	if (!isPercent(args)) {
		await expect(plot.scales.y.distr).toBe(args.yScale === 'log' ? 3 : 1);
	}
	await expectAxes(plot, args);
	await expectLineAppearance(plot, args);
	if (args.legend === 'right') {
		await expect(
			await within(root).findByTestId('legend-search-input', {}, PANEL_LOAD),
		).toBeInTheDocument();
	}
	await waitFor(
		() =>
			expect(
				root.querySelectorAll('[data-legend-item-id][aria-checked="true"]'),
			).toHaveLength(args.series + args.secondaryAxes),
		PANEL_LOAD,
	);

	if (isPercent(args)) {
		await expectPercentShares(plot, args);
	}

	// The draw hook paints after the plot mounts, so the canvas is polled.
	await waitFor(async () => {
		const coverage = lineCoverage(plot, CHART_THRESHOLD_VALUE, THRESHOLD_COLOR);
		if (args.thresholds && args.stack !== StackMode.percent) {
			await expect(coverage).toBeGreaterThan(0.4);
		} else if (!args.thresholds) {
			await expect(coverage).toBeLessThan(0.1);
		}
		if (args.thresholds && args.secondaryAxes > 0) {
			await expect(
				lineCoverage(
					plot,
					SECONDARY_THRESHOLD_VALUE,
					THRESHOLD_COLOR,
					secondaryScaleKey(SECONDARY_AXES[0].id),
				),
			).toBeGreaterThan(0.4);
		}
	}, PANEL_LOAD);
};
