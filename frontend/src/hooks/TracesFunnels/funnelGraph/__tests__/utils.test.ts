import { getSegmentRect, getStepGraphData, getYAxisSplits } from '../utils';

describe('getStepGraphData', () => {
	it('splits each step into success and error spans', () => {
		expect(
			getStepGraphData({
				total_s1_spans: 100,
				total_s1_errored_spans: 10,
				total_s2_spans: 50,
				total_s2_errored_spans: 5,
			}),
		).toStrictEqual({
			successSteps: [90, 45],
			errorSteps: [10, 5],
			totalSteps: 2,
		});
	});

	it('has no steps without data', () => {
		expect(getStepGraphData(undefined).totalSteps).toBe(0);
	});
});

describe('getYAxisSplits', () => {
	it('rounds the top up to the next step', () => {
		expect(getYAxisSplits(24000)).toStrictEqual([
			0, 5000, 10000, 15000, 20000, 25000,
		]);
	});

	it('spans zero to one when every step is empty', () => {
		const splits = getYAxisSplits(0);

		expect(splits[0]).toBe(0);
		expect(splits[splits.length - 1]).toBeCloseTo(1);
	});
});

describe('getSegmentRect', () => {
	it('cuts the inset from both ends', () => {
		expect(
			getSegmentRect({ center: 50, width: 20, base: 100, top: 60, inset: 2 }),
		).toStrictEqual({ left: 40, top: 62, width: 20, height: 36 });
	});

	it('leaves nothing of a segment thinner than both insets', () => {
		expect(
			getSegmentRect({ center: 50, width: 20, base: 100, top: 97, inset: 2 })
				.height,
		).toBe(0);
	});
});
