import type uPlot from 'uplot';

import type { PanelSeries, PanelSeriesPoint } from './types';

// uPlot data prep over the flat `PanelSeries[]`. uPlot's x is epoch seconds but
// `PanelSeriesPoint.timestamp` is epoch ms — this is the single seam between wire and chart time.

function toPlotValue(value: number): number | null {
	return Number.isFinite(value) ? value : null;
}

/**
 * Aligns all series onto one shared x-axis (union of timestamps, sorted), `null`-filling missing
 * samples. A series with no values yields an empty array (legacy `fillMissingXAxisTimestamps` parity).
 */
export function prepareAlignedData(series: PanelSeries[]): uPlot.AlignedData {
	const timestampSet = new Set<number>();
	series.forEach((s) => {
		s.values.forEach((point) => {
			timestampSet.add(Math.floor(point.timestamp / 1000));
		});
	});
	const timestamps = Array.from(timestampSet).sort((a, b) => a - b);

	const yValues = series.map((s) => {
		if (!s.values.length) {
			return [];
		}
		const valueByTimestamp = new Map<number, number | null>();
		s.values.forEach((point) => {
			valueByTimestamp.set(
				Math.floor(point.timestamp / 1000),
				toPlotValue(point.value),
			);
		});
		return timestamps.map((ts) => valueByTimestamp.get(ts) ?? null);
	});

	return [timestamps, ...yValues] as uPlot.AlignedData;
}

/** Epoch-second x values of the series' partial buckets; `undefined` when none are partial. */
export function getPartialTimestamps(
	values: PanelSeriesPoint[],
): Set<number> | undefined {
	const timestamps = new Set<number>();
	values.forEach((point) => {
		if (point.partial) {
			timestamps.add(Math.floor(point.timestamp / 1000));
		}
	});
	return timestamps.size ? timestamps : undefined;
}

/**
 * True when the series has at most one finite point — can't draw a line, so renderers degrade to
 * points (V1 `hasSingleVisiblePoint` parity).
 */
export function hasSingleVisiblePoint(values: PanelSeriesPoint[]): boolean {
	let validPointCount = 0;
	for (const point of values) {
		if (Number.isFinite(point.value)) {
			validPointCount += 1;
			if (validPointCount > 1) {
				return false;
			}
		}
	}
	return true;
}
