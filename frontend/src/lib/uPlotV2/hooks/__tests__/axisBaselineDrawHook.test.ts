import uPlot from 'uplot';

import type { LaidOutAxis } from '../../utils/axis';
import { axisBaselineDrawHook } from '../axisBaselineDrawHook';

const createPlot = (axes: LaidOutAxis[]) => {
	const moveTo = jest.fn();
	const lineTo = jest.fn();
	const ctx = {
		save: jest.fn(),
		restore: jest.fn(),
		beginPath: jest.fn(),
		stroke: jest.fn(),
		moveTo,
		lineTo,
		strokeStyle: '',
		lineWidth: 1,
	};
	const plot = Object.assign(
		new uPlot({ width: 600, height: 300, series: [] }, [[]]),
		{ axes, bbox: { left: 100, top: 10, width: 400, height: 200 }, ctx },
	);
	return { plot, moveTo, lineTo, ctx };
};

const xAxis: LaidOutAxis = {
	side: 2,
	show: true,
	// uPlot keeps a configured colour as a function.
	border: { show: true, stroke: () => '#333', width: 1 },
};

describe('axisBaselineDrawHook', () => {
	it('runs the baseline from the outermost left axis to the outermost right one', () => {
		const { plot, moveTo, lineTo, ctx } = createPlot([
			xAxis,
			{ side: 3, show: true, _pos: 60, _size: 40 },
			{ side: 3, show: true, _pos: 20, _size: 40 },
			{ side: 1, show: true, _pos: 500, _size: 50 },
		]);

		axisBaselineDrawHook(plot);

		expect(moveTo).toHaveBeenCalledWith(20, 210);
		expect(lineTo).toHaveBeenCalledWith(550, 210);
		expect(ctx.strokeStyle).toBe('#333');
	});

	it('ignores hidden axes and keeps to the plot edge without any', () => {
		const { plot, moveTo, lineTo } = createPlot([
			xAxis,
			{ side: 3, show: false, _pos: 20, _size: 40 },
		]);

		axisBaselineDrawHook(plot);

		expect(moveTo).toHaveBeenCalledWith(100, 210);
		expect(lineTo).toHaveBeenCalledWith(500, 210);
	});

	it('draws nothing when the x axis has no border to match', () => {
		const { plot, moveTo } = createPlot([{ side: 2, show: true }]);

		axisBaselineDrawHook(plot);

		expect(moveTo).not.toHaveBeenCalled();
	});
});
