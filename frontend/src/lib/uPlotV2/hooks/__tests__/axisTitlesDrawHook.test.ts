import type uPlot from 'uplot';

import { axisTitlesDrawHook } from '../axisTitlesDrawHook';

function draw(axes: object[]): {
	fillText: jest.Mock;
	translate: jest.Mock;
	rotate: jest.Mock;
} {
	const calls = {
		fillText: jest.fn(),
		translate: jest.fn(),
		rotate: jest.fn(),
	};
	axisTitlesDrawHook({
		axes,
		bbox: { left: 100, top: 10, width: 400, height: 200 },
		ctx: { save: jest.fn(), restore: jest.fn(), ...calls },
	} as unknown as uPlot);
	return calls;
}

describe('axisTitlesDrawHook', () => {
	it('centres each title on the plot height, reading away from the plot on both sides', () => {
		const { fillText, translate, rotate } = draw([
			{ title: 'Traffic', side: 3, show: true, labelGap: 3, _lpos: 40 },
			{ title: 'CPU', side: 1, show: true, labelGap: 3, _lpos: 560 },
		]);

		expect(fillText.mock.calls.map(([text]) => text)).toStrictEqual([
			'Traffic',
			'CPU',
		]);
		expect(translate.mock.calls).toStrictEqual([
			[37, 110],
			[563, 110],
		]);
		expect(rotate.mock.calls).toStrictEqual([[-Math.PI / 2], [Math.PI / 2]]);
	});

	it('skips untitled and hidden axes', () => {
		const { fillText } = draw([
			{ side: 3, show: true, _lpos: 40 },
			{ title: 'CPU', side: 1, show: false, _lpos: 560 },
		]);

		expect(fillText).not.toHaveBeenCalled();
	});
});
