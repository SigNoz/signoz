import {
	axisBaselineDrawHook,
	type BaselinePlot,
} from '../axisBaselineDrawHook';

function createPlot(axes: BaselinePlot['axes']): {
	plot: BaselinePlot;
	moveTo: jest.Mock;
	lineTo: jest.Mock;
} {
	const moveTo = jest.fn();
	const lineTo = jest.fn();
	const plot: BaselinePlot = {
		axes,
		bbox: { left: 100, top: 10, width: 400, height: 200 },
		ctx: {
			save: jest.fn(),
			restore: jest.fn(),
			beginPath: jest.fn(),
			stroke: jest.fn(),
			moveTo,
			lineTo,
			strokeStyle: '',
			lineWidth: 1,
		},
	};
	return { plot, moveTo, lineTo };
}

const xAxis: BaselinePlot['axes'][number] = {
	side: 2,
	show: true,
	border: { show: true, stroke: '#333', width: 1 },
};

describe('axisBaselineDrawHook', () => {
	it('runs the baseline from the outermost left axis to the outermost right one', () => {
		const { plot, moveTo, lineTo } = createPlot([
			xAxis,
			{ side: 3, show: true, _pos: 60, _size: 40 },
			{ side: 3, show: true, _pos: 20, _size: 40 },
			{ side: 1, show: true, _pos: 500, _size: 50 },
		]);

		axisBaselineDrawHook(plot);

		expect(moveTo).toHaveBeenCalledWith(20, 210);
		expect(lineTo).toHaveBeenCalledWith(550, 210);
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
