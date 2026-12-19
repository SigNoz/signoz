import {
	DashboardtypesLineInterpolationDTO,
	DashboardtypesPrecisionOptionDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';

import {
	previewPath,
	previewPlot,
	previewSeries,
	previewTicks,
} from '../axisPreview';
import { PREVIEW } from '../axisPreviewConstants';

describe('axisPreview', () => {
	it('labels three ticks across the soft range in the axis unit and decimals', () => {
		const ticks = previewTicks(
			{
				id: 'a',
				unit: 'ms',
				softMin: 0,
				softMax: 1000,
				decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_1,
			},
			false,
		);

		expect(ticks.map((tick) => tick.text)).toStrictEqual([
			'0 ms',
			'500 ms',
			'1 s',
		]);
		expect(ticks.map((tick) => tick.y)).toStrictEqual([96, 53, 10]);
	});

	it('shows decades on a log axis and shares under a percent stack', () => {
		expect(
			previewTicks({ id: 'a', unit: 'ms', isLogScale: true }, false).map(
				(tick) => tick.text,
			),
		).toStrictEqual(['1 ms', '10 ms', '100 ms']);
		expect(
			previewTicks(
				{ id: 'a', unit: 'ms', stack: DashboardtypesStackModeDTO.percent },
				true,
			).map((tick) => tick.text),
		).toStrictEqual(['0%', '50%', '100%']);
	});

	it('widens the gutters for a long tick label, and more for an axis label', () => {
		const short = previewPlot([{ y: 0, text: '100' }], false);
		const long = previewPlot([{ y: 0, text: '100 ops/min' }], false);
		const labelled = previewPlot([{ y: 0, text: '100 ops/min' }], true);

		expect(short).toStrictEqual({ left: 44, right: PREVIEW.width - 44 });
		expect(long.left).toBeGreaterThan(short.left);
		expect(labelled.left).toBe(long.left + PREVIEW.labelSpace - 4);
	});

	it('stacks the sample series only under a stacking mode', () => {
		const [bottom, top] = previewSeries(DashboardtypesStackModeDTO.normal);
		expect(top[0]).toBe(bottom[0] + 0.15);
		expect(previewSeries(DashboardtypesStackModeDTO.percent)[1]).toStrictEqual([
			1, 1, 1, 1, 1,
		]);
		expect(previewSeries(DashboardtypesStackModeDTO.none)[1][0]).toBe(0.15);
	});

	it('draws a step path that moves across before it rises', () => {
		const plot = { left: 0, right: 100 };

		expect(
			previewPath([0, 1], DashboardtypesLineInterpolationDTO.step_after, plot),
		).toBe('M0 96 H100 V10');
		expect(
			previewPath([0, 1], DashboardtypesLineInterpolationDTO.step_before, plot),
		).toBe('M0 96 V10 H100');
		expect(
			previewPath([0, 1], DashboardtypesLineInterpolationDTO.linear, plot),
		).toBe('M0 96 L100 10');
	});
});
