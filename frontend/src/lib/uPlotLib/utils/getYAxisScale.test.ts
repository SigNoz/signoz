import { PANEL_TYPES } from 'constants/queryBuilder';
import { ThresholdProps } from 'types/api/widgets/threshold';
import { QueryDataV3 } from 'types/api/widgets/getQuery';

import {
	GetYAxisScale,
	getYAxisScale,
	getYAxisScaleForAnomalyDetection,
} from './getYAxisScale';

describe('getYAxisScale', () => {
	const mockThresholds: ThresholdProps[] = [
		{
			index: '1',
			keyIndex: 1,
			thresholdValue: 10,
			thresholdUnit: 'percentunit',
			moveThreshold(): void {
				// no-op
			},
			selectedGraph: PANEL_TYPES.TIME_SERIES,
		},
		{
			index: '2',
			keyIndex: 2,
			thresholdValue: 20,
			thresholdUnit: 'percentunit',
			moveThreshold(): void {
				// no-op
			},
			selectedGraph: PANEL_TYPES.TIME_SERIES,
		},
	];

	const mockSeriesData: QueryDataV3[] = [
		{
			list: null,
			queryName: 'Mock Query',
			series: [
				{
					labels: {},
					labelsArray: [],
					values: [
						{ timestamp: 1, value: '15' },
						{ timestamp: 2, value: '25' },
					],
				},
			],
		},
	];

	const mockYAxisUnit = 'percentunit';
	const mockSoftMin = 5;
	const mockSoftMax = 30;

	it('threshold absent, series data absent and softmin and softmax is absent', () => {
		const result = getYAxisScale({
			thresholds: [],
			series: [],
			yAxisUnit: undefined,
			softMin: null,
			softMax: null,
		} as GetYAxisScale);

		expect(result).toStrictEqual({ auto: true });
	});

	it('Threshold absent, series data present softmin and softmax present', () => {
		const result = getYAxisScale({
			thresholds: [],
			series: mockSeriesData,
			yAxisUnit: mockYAxisUnit,
			softMin: mockSoftMin,
			softMax: mockSoftMax,
		} as GetYAxisScale);

		expect(result).toStrictEqual({
			auto: false,
			range: [5, 30],
		});
	});

	it('Only series data present', () => {
		const result = getYAxisScale({
			thresholds: [],
			series: mockSeriesData,
			yAxisUnit: mockYAxisUnit,
			softMin: null,
			softMax: null,
		} as GetYAxisScale);

		expect(result).toStrictEqual({ auto: true });
	});

	it('Threshold absent, series data present, softmin present and softmax absent', () => {
		const result = getYAxisScale({
			thresholds: [],
			series: mockSeriesData,
			yAxisUnit: mockYAxisUnit,
			softMin: mockSoftMin,
			softMax: null,
		} as GetYAxisScale);

		expect(result).toStrictEqual({
			auto: false,
			range: [5, 25],
		});
	});

	it('Threshold absent, series data present, softmin absent and softmax present', () => {
		const result = getYAxisScale({
			thresholds: [],
			series: mockSeriesData,
			yAxisUnit: mockYAxisUnit,
			softMin: null,
			softMax: mockSoftMax,
		} as GetYAxisScale);

		expect(result).toStrictEqual({
			auto: false,
			range: [15, 30],
		});
	});

	it('Threshold present, series absent and softmin and softmax present', () => {
		const result = getYAxisScale({
			thresholds: mockThresholds,
			series: [],
			yAxisUnit: mockYAxisUnit,
			softMin: mockSoftMin,
			softMax: mockSoftMax,
		} as GetYAxisScale);

		expect(result).toStrictEqual({
			auto: false,
			range: [5, 30],
		});
	});

	it('Only threshold data present', () => {
		const result = getYAxisScale({
			thresholds: mockThresholds,
			series: [],
			yAxisUnit: mockYAxisUnit,
			softMin: null,
			softMax: null,
		} as GetYAxisScale);

		expect(result).toStrictEqual({
			auto: false,
			range: [10, 20],
		});
	});

	it('Threshold present, series absent, softmin absent and softmax present', () => {
		const result = getYAxisScale({
			thresholds: mockThresholds,
			series: [],
			yAxisUnit: mockYAxisUnit,
			softMin: null,
			softMax: mockSoftMax,
		} as GetYAxisScale);

		expect(result).toStrictEqual({
			auto: false,
			range: [10, 30],
		});
	});

	it('Threshold data present, series data absent, softmin present and softmax absent', () => {
		const result = getYAxisScale({
			thresholds: mockThresholds,
			series: [],
			yAxisUnit: mockYAxisUnit,
			softMin: mockSoftMin,
			softMax: null,
		} as GetYAxisScale);

		expect(result).toStrictEqual({
			auto: false,
			range: [5, 20],
		});
	});

	it('Threshold data absent, series absent, softmin and softmax present', () => {
		const result = getYAxisScale({
			thresholds: [],
			series: [],
			yAxisUnit: mockYAxisUnit,
			softMin: mockSoftMin,
			softMax: mockSoftMax,
		} as GetYAxisScale);

		expect(result).toStrictEqual({
			range: {
				min: { soft: mockSoftMin, mode: 2 },
				max: { soft: mockSoftMax, mode: 2 },
			},
		});
	});

	it('All data present', () => {
		const result = getYAxisScale({
			thresholds: mockThresholds,
			series: mockSeriesData,
			yAxisUnit: mockYAxisUnit,
			softMin: mockSoftMin,
			softMax: mockSoftMax,
		} as GetYAxisScale);

		expect(result).toStrictEqual({
			auto: false,
			range: [5, 30],
		});
	});

	describe('threshold unit differs from y-axis unit', () => {
		const makeThreshold = (
			thresholdValue: number,
			thresholdUnit: string,
		): ThresholdProps => ({
			index: `${thresholdValue}${thresholdUnit}`,
			keyIndex: 1,
			thresholdValue,
			thresholdUnit,
			moveThreshold(): void {
				// no-op
			},
			selectedGraph: PANEL_TYPES.TIME_SERIES,
		});

		const makeSeries = (values: number[]): QueryDataV3[] => [
			{
				list: null,
				queryName: 'A',
				series: [
					{
						labels: {},
						labelsArray: [],
						values: values.map((value, i) => ({
							timestamp: i,
							value: String(value),
						})),
					},
				],
			},
		];

		it('converts the first threshold before using it in the range', () => {
			const result = getYAxisScale({
				thresholds: [makeThreshold(1, 's')],
				series: makeSeries([500, 1200]),
				yAxisUnit: 'ms',
				softMin: null,
				softMax: null,
			});

			expect(result).toStrictEqual({ auto: false, range: [500, 1200] });
		});

		it('does not stretch the axis to the raw first threshold value', () => {
			const result = getYAxisScale({
				thresholds: [makeThreshold(2000, 'ms')],
				series: makeSeries([1, 5]),
				yAxisUnit: 's',
				softMin: null,
				softMax: null,
			});

			expect(result).toStrictEqual({ auto: false, range: [1, 5] });
		});

		it('ignores a first threshold whose unit cannot be converted', () => {
			const result = getYAxisScale({
				thresholds: [makeThreshold(100, 'unknown-unit')],
				series: makeSeries([500, 1200]),
				yAxisUnit: 'ms',
				softMin: null,
				softMax: null,
			});

			expect(result).toStrictEqual({ auto: false, range: [500, 1200] });
		});

		it('uses only converted thresholds when there is no series data', () => {
			const result = getYAxisScale({
				thresholds: [makeThreshold(1, 's'), makeThreshold(500, 'ms')],
				series: [],
				yAxisUnit: 'ms',
				softMin: null,
				softMax: null,
			});

			expect(result).toStrictEqual({ auto: false, range: [500, 1000] });
		});

		it('falls back to soft min and max when no threshold can be converted', () => {
			const result = getYAxisScale({
				thresholds: [makeThreshold(100, 'unknown-unit')],
				series: [],
				yAxisUnit: 'ms',
				softMin: 5,
				softMax: 30,
			});

			expect(result).toStrictEqual({
				range: {
					min: { soft: 5, mode: 2 },
					max: { soft: 30, mode: 2 },
				},
			});
		});

		it('auto-scales when no threshold can be converted and there is nothing else', () => {
			const result = getYAxisScale({
				thresholds: [makeThreshold(100, 'unknown-unit')],
				series: [],
				yAxisUnit: 'ms',
				softMin: null,
				softMax: null,
			});

			expect(result).toStrictEqual({ auto: true });
		});
	});
});

describe('getYAxisScaleForAnomalyDetection', () => {
	it('handles more points than fit in a call stack', () => {
		const values = Array.from({ length: 500_000 }, (_, i) => i % 100);
		values[42] = 200;

		const result = getYAxisScaleForAnomalyDetection({
			seriesData: {},
			selectedSeries: null,
			initialData: [[0], values],
		});

		expect(result).toStrictEqual({
			auto: false,
			range: [expect.closeTo(-20), expect.closeTo(220)],
		});
	});

	it('ignores gaps', () => {
		const result = getYAxisScaleForAnomalyDetection({
			seriesData: {},
			selectedSeries: null,
			initialData: [
				[0, 1, 2],
				[10, null, 20],
			],
		});

		expect(result).toStrictEqual({
			auto: false,
			range: [expect.closeTo(9), expect.closeTo(22)],
		});
	});

	it('falls back to 0 for empty data', () => {
		const result = getYAxisScaleForAnomalyDetection({
			seriesData: {},
			selectedSeries: null,
			initialData: [[]],
		});

		expect(result.range).toStrictEqual([0, 0]);
	});
});
