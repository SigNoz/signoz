import { act, renderHook } from '@testing-library/react';
import { ATTRIBUTE_TYPES } from 'constants/queryBuilder';
import {
	BaseAutocompleteData,
	DataTypes,
} from 'types/api/queryBuilder/queryAutocompleteResponse';
import { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import {
	DataSource,
	MetricAggregateOperator,
	ReduceOperators,
} from 'types/common/queryBuilder';

import { useQueryBuilder } from '../useQueryBuilder';
import { useQueryOperations } from '../useQueryBuilderOperations';

// Mock the useQueryBuilder hook
jest.mock('../useQueryBuilder', () => ({
	useQueryBuilder: jest.fn(),
}));

describe('useQueryBuilderOperations - Empty Aggregate Attribute Type', () => {
	const mockHandleSetQueryData = jest.fn();
	const mockHandleSetFormulaData = jest.fn();
	const mockRemoveQueryBuilderEntityByIndex = jest.fn();
	const mockSetLastUsedQuery = jest.fn();
	const mockRedirectWithQueryBuilderData = jest.fn();

	const defaultMockQuery: IBuilderQuery = {
		dataSource: DataSource.METRICS,
		aggregateOperator: MetricAggregateOperator.AVG,
		aggregateAttribute: {
			key: 'test_metric',
			dataType: DataTypes.Float64,
			type: ATTRIBUTE_TYPES.GAUGE,
		} as BaseAutocompleteData,
		timeAggregation: MetricAggregateOperator.AVG,
		spaceAggregation: '',
		aggregations: [
			{
				timeAggregation: MetricAggregateOperator.AVG,
				metricName: 'test_metric',
				temporality: '',
				spaceAggregation: '',
			},
		],
		having: [],
		limit: null,
		queryName: 'test_query',
		functions: [],
		filters: {
			items: [],
			op: 'AND',
		},
		groupBy: [],
		orderBy: [],
		stepInterval: 60,
		expression: '',
		disabled: false,
		reduceTo: ReduceOperators.AVG,
		legend: '',
	};

	const setupMockQueryBuilder = (panelType = 'time_series'): void => {
		(useQueryBuilder as jest.Mock).mockReturnValue({
			handleSetQueryData: mockHandleSetQueryData,
			handleSetFormulaData: mockHandleSetFormulaData,
			removeQueryBuilderEntityByIndex: mockRemoveQueryBuilderEntityByIndex,
			setLastUsedQuery: mockSetLastUsedQuery,
			redirectWithQueryBuilderData: mockRedirectWithQueryBuilderData,
			panelType,
			currentQuery: {
				builder: {
					queryData: [defaultMockQuery, defaultMockQuery],
				},
			},
		});
	};

	const renderHookWithProps = (
		props = {},
	): { current: ReturnType<typeof useQueryOperations> } => {
		const { result } = renderHook(() =>
			useQueryOperations({
				query: defaultMockQuery,
				index: 0,
				...props,
			}),
		);
		return result;
	};

	beforeEach(() => {
		jest.clearAllMocks();
		setupMockQueryBuilder();
	});

	describe('handleChangeAggregatorAttribute', () => {
		it('defaults an unknown metric to avg over time and space', () => {
			const result = renderHookWithProps();
			const newAttribute: BaseAutocompleteData = {
				key: 'new_metric',
				dataType: DataTypes.Float64,
				type: '',
			};

			act(() => {
				result.current.handleChangeAggregatorAttribute(newAttribute);
			});

			expect(mockHandleSetQueryData).toHaveBeenCalledWith(
				0,
				expect.objectContaining({
					aggregateAttribute: newAttribute,
					aggregations: [
						{
							timeAggregation: MetricAggregateOperator.AVG,
							metricName: 'new_metric',
							temporality: '',
							spaceAggregation: MetricAggregateOperator.AVG,
						},
					],
				}),
			);
		});

		it('defaults a metric with no name or type to avg over time and sum over space', () => {
			const result = renderHookWithProps();
			const newAttribute: BaseAutocompleteData = {
				key: '',
				dataType: DataTypes.Float64,
				type: '',
			};

			act(() => {
				result.current.handleChangeAggregatorAttribute(newAttribute);
			});

			expect(mockHandleSetQueryData).toHaveBeenCalledWith(
				0,
				expect.objectContaining({
					aggregateAttribute: newAttribute,
					aggregations: [
						{
							timeAggregation: MetricAggregateOperator.AVG,
							metricName: '',
							temporality: '',
							spaceAggregation: MetricAggregateOperator.SUM,
						},
					],
				}),
			);
		});

		it('should preserve aggregation operators when metric type remains the same (GAUGE to GAUGE)', () => {
			const result = renderHookWithProps();
			const newAttribute: BaseAutocompleteData = {
				key: 'new_gauge_metric',
				dataType: DataTypes.Float64,
				type: ATTRIBUTE_TYPES.GAUGE,
			};

			act(() => {
				result.current.handleChangeAggregatorAttribute(newAttribute);
			});

			expect(mockHandleSetQueryData).toHaveBeenCalledWith(
				0,
				expect.objectContaining({
					aggregateAttribute: newAttribute,
					aggregations: [
						{
							timeAggregation: MetricAggregateOperator.AVG,
							metricName: 'new_gauge_metric',
							temporality: '',
							spaceAggregation: '',
						},
					],
				}),
			);
		});

		it('should reset aggregation operators when metric type changes (GAUGE to SUM) with v5 from start', () => {
			const result = renderHookWithProps();
			const newAttribute: BaseAutocompleteData = {
				key: 'new_sum_metric',
				dataType: DataTypes.Float64,
				type: ATTRIBUTE_TYPES.SUM,
			};

			act(() => {
				result.current.handleChangeAggregatorAttribute(newAttribute);
			});

			expect(mockHandleSetQueryData).toHaveBeenCalledWith(
				0,
				expect.objectContaining({
					aggregations: [
						{
							timeAggregation: MetricAggregateOperator.RATE,
							metricName: 'new_sum_metric',
							temporality: '',
							spaceAggregation: MetricAggregateOperator.SUM,
							reduceTo: ReduceOperators.SUM,
						},
					],
				}),
			);
		});

		it('should preserve aggregation operators when metric type remains the same (SUM to SUM)', () => {
			const sumMockQuery: IBuilderQuery = {
				...defaultMockQuery,
				aggregateAttribute: undefined,
				aggregateOperator: '',
				timeAggregation: undefined,
				spaceAggregation: undefined,
				aggregations: [
					{
						timeAggregation: MetricAggregateOperator.RATE,
						metricName: 'original_sum_metric',
						temporality: '',
						spaceAggregation: MetricAggregateOperator.SUM,
						reduceTo: ReduceOperators.SUM,
					},
				],
			};

			const { result } = renderHook(() =>
				useQueryOperations({
					query: sumMockQuery,
					index: 0,
				}),
			);

			const newAttribute: BaseAutocompleteData = {
				key: 'new_sum_metric',
				dataType: DataTypes.Float64,
				type: ATTRIBUTE_TYPES.SUM,
			};

			act(() => {
				result.current.handleChangeAggregatorAttribute(newAttribute);
			});

			expect(mockHandleSetQueryData).toHaveBeenCalledWith(
				0,
				expect.objectContaining({
					aggregateAttribute: newAttribute,
					aggregations: [
						{
							timeAggregation: MetricAggregateOperator.RATE,
							metricName: 'new_sum_metric',
							temporality: '',
							spaceAggregation: MetricAggregateOperator.SUM,
							reduceTo: ReduceOperators.SUM,
						},
					],
				}),
			);
		});

		it('should reset operators when going from gauge -> empty -> gauge', () => {
			// Start with a gauge metric
			const gaugeQuery: IBuilderQuery = {
				...defaultMockQuery,
				aggregateAttribute: {
					key: 'original_gauge',
					dataType: DataTypes.Float64,
					type: ATTRIBUTE_TYPES.GAUGE,
				} as BaseAutocompleteData,
				aggregations: [
					{
						timeAggregation: MetricAggregateOperator.COUNT_DISTINCT,
						metricName: 'original_gauge',
						temporality: '',
						spaceAggregation: '',
						reduceTo: ReduceOperators.AVG,
					},
				],
			};
			const { result, rerender } = renderHook(
				({ query }) =>
					useQueryOperations({
						query,
						index: 0,
					}),
				{
					initialProps: { query: gaugeQuery },
				},
			);

			// Re-render with empty attribute
			const emptyAttribute: BaseAutocompleteData = {
				key: '',
				dataType: DataTypes.Float64,
				type: '',
			};
			const emptyQuery: IBuilderQuery = {
				...defaultMockQuery,
				aggregateAttribute: emptyAttribute,
				aggregations: [
					{
						timeAggregation: MetricAggregateOperator.COUNT,
						metricName: '',
						temporality: '',
						spaceAggregation: MetricAggregateOperator.SUM,
						reduceTo: ReduceOperators.AVG,
					},
				],
			};
			rerender({ query: emptyQuery });

			// Change to a new gauge metric
			const newGaugeAttribute: BaseAutocompleteData = {
				key: 'new_gauge',
				dataType: DataTypes.Float64,
				type: ATTRIBUTE_TYPES.GAUGE,
			};
			act(() => {
				result.current.handleChangeAggregatorAttribute(newGaugeAttribute);
			});

			expect(mockHandleSetQueryData).toHaveBeenLastCalledWith(
				0,
				expect.objectContaining({
					aggregateAttribute: newGaugeAttribute,
					aggregations: [
						{
							timeAggregation: MetricAggregateOperator.AVG,
							metricName: 'new_gauge',
							temporality: '',
							spaceAggregation: MetricAggregateOperator.AVG,
							reduceTo: ReduceOperators.AVG,
						},
					],
				}),
			);
		});
	});

	describe('time aggregation options for the metric a query holds', () => {
		const queryWithMetric = (type: ATTRIBUTE_TYPES): IBuilderQuery => ({
			...defaultMockQuery,
			aggregateAttribute: {
				key: 'held_metric',
				dataType: DataTypes.Float64,
				type,
			} as BaseAutocompleteData,
		});

		it('offers rate and increase for a sum metric', () => {
			const result = renderHookWithProps({
				query: queryWithMetric(ATTRIBUTE_TYPES.SUM),
			});

			expect(result.current.operators.map((o) => o.value)).toStrictEqual([
				MetricAggregateOperator.RATE,
				MetricAggregateOperator.INCREASE,
			]);
		});

		it('offers latest through count distinct for a gauge metric', () => {
			const result = renderHookWithProps({
				query: queryWithMetric(ATTRIBUTE_TYPES.GAUGE),
			});

			expect(result.current.operators.map((o) => o.value)).toStrictEqual([
				MetricAggregateOperator.LATEST,
				MetricAggregateOperator.SUM,
				MetricAggregateOperator.AVG,
				MetricAggregateOperator.MIN,
				MetricAggregateOperator.MAX,
				MetricAggregateOperator.COUNT,
				MetricAggregateOperator.COUNT_DISTINCT,
			]);
		});
	});

	describe('spaceAggregationOptions for a histogram metric', () => {
		const histogramQuery: IBuilderQuery = {
			...defaultMockQuery,
			aggregateAttribute: {
				key: 'signoz_latency',
				dataType: DataTypes.Float64,
				type: ATTRIBUTE_TYPES.HISTOGRAM,
			} as BaseAutocompleteData,
		};

		it('offers the percentiles on a time series panel', () => {
			const result = renderHookWithProps({ query: histogramQuery });

			expect(
				result.current.spaceAggregationOptions.map((o) => o.value),
			).toStrictEqual([
				MetricAggregateOperator.P50,
				MetricAggregateOperator.P75,
				MetricAggregateOperator.P90,
				MetricAggregateOperator.P95,
				MetricAggregateOperator.P99,
			]);
		});

		it('offers count alone on a heatmap panel, whose Y axis is the `le` labels', () => {
			setupMockQueryBuilder('heatmap');

			const result = renderHookWithProps({ query: histogramQuery });

			expect(
				result.current.spaceAggregationOptions.map((o) => o.value),
			).toStrictEqual([MetricAggregateOperator.COUNT]);
		});
	});

	describe('picking a histogram metric', () => {
		const histogramAttribute: BaseAutocompleteData = {
			key: 'http.client.duration.bucket',
			dataType: DataTypes.Float64,
			type: ATTRIBUTE_TYPES.HISTOGRAM,
		};

		it('defaults the spatial aggregation to p90 on a time series panel', () => {
			const result = renderHookWithProps();
			act(() => {
				result.current.handleChangeAggregatorAttribute(histogramAttribute);
			});

			expect(mockHandleSetQueryData).toHaveBeenLastCalledWith(
				0,
				expect.objectContaining({
					aggregations: [
						expect.objectContaining({
							spaceAggregation: MetricAggregateOperator.P90,
						}),
					],
				}),
			);
		});

		it('defaults it to count on a heatmap panel, which offers nothing else', () => {
			setupMockQueryBuilder('heatmap');

			const result = renderHookWithProps();
			act(() => {
				result.current.handleChangeAggregatorAttribute(histogramAttribute);
			});

			expect(mockHandleSetQueryData).toHaveBeenLastCalledWith(
				0,
				expect.objectContaining({
					aggregations: [
						expect.objectContaining({
							spaceAggregation: MetricAggregateOperator.COUNT,
						}),
					],
				}),
			);
		});

		it('drops the bucket axis a gauge had chosen, since `le` is the axis now', () => {
			setupMockQueryBuilder('heatmap');

			const result = renderHookWithProps({
				query: {
					...defaultMockQuery,
					bucketOptions: { kind: 'log', spec: { scale: 2 } },
				},
			});
			act(() => {
				result.current.handleChangeAggregatorAttribute(histogramAttribute);
			});

			expect(mockHandleSetQueryData).toHaveBeenLastCalledWith(
				0,
				expect.objectContaining({ bucketOptions: undefined }),
			);
		});
	});

	describe('handleChangeQueryData on a heatmap', () => {
		it('moves the sort on the old field to the new one', () => {
			setupMockQueryBuilder('heatmap');
			const result = renderHookWithProps({
				query: {
					...defaultMockQuery,
					dataSource: DataSource.TRACES,
					aggregations: [{ expression: 'duration_nano' }],
					orderBy: [{ columnName: 'duration_nano', order: 'desc' }],
				},
			});
			act(() => {
				result.current.handleChangeQueryData('aggregations', [
					{ expression: 'attribute.quantity' },
				]);
			});

			expect(mockHandleSetQueryData).toHaveBeenLastCalledWith(
				0,
				expect.objectContaining({
					aggregations: [{ expression: 'attribute.quantity' }],
					orderBy: [{ columnName: 'attribute.quantity', order: 'desc' }],
				}),
			);
		});
	});

	describe('handleChangeDataSource', () => {
		it.each([
			['heatmap', ''],
			['time_series', 'count() '],
		])(
			'seeds the traces aggregation on a %s panel with %j',
			(panelType, expression) => {
				setupMockQueryBuilder(panelType);

				const result = renderHookWithProps();
				act(() => {
					result.current.handleChangeDataSource(DataSource.TRACES);
				});

				expect(mockHandleSetQueryData).toHaveBeenLastCalledWith(
					0,
					expect.objectContaining({
						dataSource: DataSource.TRACES,
						aggregations: [{ expression }],
					}),
				);
			},
		);

		it('keeps only the switched query on a distribution panel moving to traces', () => {
			setupMockQueryBuilder('distribution');

			const result = renderHookWithProps({
				query: { ...defaultMockQuery, queryName: 'B', disabled: true },
				index: 1,
			});
			act(() => {
				result.current.handleChangeDataSource(DataSource.TRACES);
			});

			expect(mockHandleSetQueryData).not.toHaveBeenCalled();
			const [next] = mockRedirectWithQueryBuilderData.mock.calls[0];
			expect(next.builder.queryFormulas).toStrictEqual([]);
			expect(next.builder.queryData).toHaveLength(1);
			expect(next.builder.queryData[0]).toEqual(
				expect.objectContaining({
					queryName: 'B',
					dataSource: DataSource.TRACES,
					disabled: false,
				}),
			);
		});

		it('keeps every query on a distribution panel moving to metrics', () => {
			setupMockQueryBuilder('distribution');

			const result = renderHookWithProps({ index: 1 });
			act(() => {
				result.current.handleChangeDataSource(DataSource.METRICS);
			});

			expect(mockRedirectWithQueryBuilderData).not.toHaveBeenCalled();
			expect(mockHandleSetQueryData).toHaveBeenLastCalledWith(
				1,
				expect.objectContaining({ dataSource: DataSource.METRICS }),
			);
		});
	});
});
