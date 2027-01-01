/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesAreaChartPanelSpecDTOKind as AreaChartKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesBarChartPanelSpecDTOKind as BarChartKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesDistributionPanelSpecDTOKind as DistributionKind,
	DashboardtypesDistributionYScaleDTO as DistributionYScale,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesHeatmapPanelSpecDTOKind as HeatmapKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesHistogramPanelSpecDTOKind as HistogramKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesListPanelSpecDTOKind as ListKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesNumberPanelSpecDTOKind as NumberKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesPieChartPanelSpecDTOKind as PieChartKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTablePanelSpecDTOKind as TableKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTextPanelSpecDTOKind as TextKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTopListPanelSpecDTOKind as TopListKind,
	MetrictypesSpaceAggregationDTO as SpaceAggregation,
	DashboardtypesLineInterpolationDTO as LineInterpolation,
	DashboardtypesDistributionStackModeDTO as DistributionStackMode,
	DashboardtypesStackModeDTO as StackMode,
	DashboardtypesTextModeDTO as TextMode,
	Querybuildertypesv5RequestTypeDTO as RequestType,
	type DashboardtypesAxesDTO,
	type DashboardtypesAxisThresholdDTO,
	type DashboardtypesPanelPluginDTO,
	type DashboardtypesQueryDTO,
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesPrecisionOptionDTO,
} from 'api/generated/services/sigNoz.schemas';

import {
	DISTRIBUTION_CLAMP,
	HEATMAP_FIXED_COUNTS,
	SECONDARY_AXES,
	TABLE_SECOND_COLUMN,
	TABLE_THRESHOLD_VALUE,
	TABLE_VALUE_COLUMN,
	TOP_LIST_BAR_COLOR,
} from './constants';
import {
	comparisonThresholds,
	labelThresholds,
	bucketQuery,
	logQuery,
	metricQuery,
	secondaryAxisThresholds,
	tableThresholds,
	TEXT_BODIES,
} from './panelQueries';
import type { PanelArgs, PanelUnit } from './types';

interface PanelShape {
	plugin: DashboardtypesPanelPluginDTO;
	queries: DashboardtypesQueryDTO[];
}

const unitOf = (unit: PanelUnit): string | undefined =>
	unit === 'none' ? undefined : unit;

/** The grouped latency query, then one ungrouped query per secondary axis. */
const timeSeriesQueries = (secondaryAxes = 0): DashboardtypesQueryDTO[] => [
	metricQuery(RequestType.time_series, { grouped: true }),
	...SECONDARY_AXES.slice(0, secondaryAxes).map((axis) =>
		metricQuery(RequestType.time_series, {
			grouped: false,
			name: axis.query,
			metricName: axis.metricName,
			legend: axis.legend,
		}),
	),
];

/** The first secondary axis carries the log toggle, a label and one decimal. */
const secondaryAxes = (args: PanelArgs): DashboardtypesSecondaryAxisDTO[] =>
	SECONDARY_AXES.slice(0, args.secondaryAxes).map((axis, index) => ({
		id: axis.id,
		unit: axis.unit,
		side: axis.side,
		isLogScale: index === 0 && args.secondaryLog,
		stack: StackMode.none,
		series: [axis.query],
		...(index === 0 && {
			label: axis.legend,
			decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_1,
		}),
	}));

/** The primary axis from its controls, then the secondary axes. */
const axesOf = (args: PanelArgs): DashboardtypesAxesDTO => ({
	isLogScale: args.yScale === 'log',
	side: args.primarySide,
	secondary: secondaryAxes(args),
});

/** The primary line, plus one on the first secondary axis once there is one. */
const chartThresholds = (args: PanelArgs): DashboardtypesAxisThresholdDTO[] => [
	...labelThresholds(args.thresholds),
	...secondaryAxisThresholds(args.thresholds && args.secondaryAxes > 0),
];

export const panelShape = (args: PanelArgs): PanelShape => {
	const formatting = { unit: unitOf(args.unit) };
	const legend = { position: args.legend };
	const axes = axesOf(args);
	const thresholds = chartThresholds(args);
	const chartAppearance = {
		lineStyle: args.lineStyle,
		showPoints: args.showPoints,
		spanGaps:
			args.spanGaps === 'break-10m'
				? { fillOnlyBelow: true, fillLessThan: '10m' }
				: { fillOnlyBelow: false },
		...(args.secondaryAxes > 0 && {
			queries: {
				[SECONDARY_AXES[0].query]: {
					lineInterpolation: LineInterpolation.step_after,
				},
			},
		}),
	};

	switch (args.kind) {
		case 'Bar':
			return {
				plugin: {
					kind: BarChartKind['signoz/BarChartPanel'],
					spec: {
						axes,
						formatting,
						legend,
						thresholds,
						visualization: { stackedBarChart: args.stack !== StackMode.none },
					},
				},
				queries: timeSeriesQueries(args.secondaryAxes),
			};
		case 'Area':
			return {
				plugin: {
					kind: AreaChartKind['signoz/AreaChartPanel'],
					spec: {
						axes,
						chartAppearance,
						formatting,
						legend,
						thresholds,
						visualization: { stack: args.stack },
					},
				},
				queries: timeSeriesQueries(args.secondaryAxes),
			};
		case 'Histogram':
			return {
				plugin: {
					kind: HistogramKind['signoz/HistogramPanel'],
					spec: {
						legend,
						histogramBuckets: {
							bucketWidth:
								args.bucketWidth === 'auto' ? undefined : Number(args.bucketWidth),
						},
					},
				},
				queries: timeSeriesQueries(),
			};
		case 'Heatmap':
			return {
				plugin: {
					kind: HeatmapKind['signoz/HeatmapPanel'],
					spec: {
						formatting,
						legend,
						axes: { y: { scale: args.heatmapScale } },
						chartAppearance: {
							colors: {
								palette: args.palette,
								...(args.heatmapCounts === 'fixed'
									? {
											minCount: HEATMAP_FIXED_COUNTS.min,
											maxCount: HEATMAP_FIXED_COUNTS.max,
										}
									: {}),
							},
						},
					},
				},
				queries: [
					bucketQuery(args.bucketSource, RequestType.heatmap, {
						grouped: true,
						heatmap: true,
					}),
				],
			};
		case 'Distribution':
			return {
				plugin: {
					kind: DistributionKind['signoz/DistributionPanel'],
					spec: {
						visualization: { stack: DistributionStackMode[args.stack] },
						formatting,
						legend,
						axes: {
							x: args.distributionXRange === 'clamped' ? DISTRIBUTION_CLAMP : {},
							y: {
								scale:
									args.yScale === 'log'
										? DistributionYScale.log
										: DistributionYScale.linear,
							},
						},
						chartAppearance: {
							percentiles: { enabled: args.percentiles, values: [50, 90, 99] },
						},
					},
				},
				queries: [
					bucketQuery(args.bucketSource, RequestType.distribution, {
						grouped: true,
						histogram: true,
					}),
				],
			};
		case 'Pie':
			return {
				plugin: {
					kind: PieChartKind['signoz/PieChartPanel'],
					spec: { formatting, legend },
				},
				queries: [metricQuery(RequestType.scalar, { grouped: true })],
			};
		case 'Number':
			return {
				plugin: {
					kind: NumberKind['signoz/NumberPanel'],
					spec: {
						formatting,
						thresholds: comparisonThresholds(args.thresholds),
					},
				},
				queries: [metricQuery(RequestType.scalar, { grouped: false })],
			};
		case 'Table':
			return {
				plugin: {
					kind: TableKind['signoz/TablePanel'],
					spec: {
						formatting: {
							columnUnits:
								args.columnUnits && formatting.unit
									? { [TABLE_VALUE_COLUMN]: formatting.unit }
									: {},
						},
						thresholds: tableThresholds(args.thresholds),
					},
				},
				queries: [
					metricQuery(RequestType.scalar, { grouped: true }),
					metricQuery(RequestType.scalar, {
						grouped: true,
						name: TABLE_SECOND_COLUMN,
						metricName: 'signoz_errors',
					}),
				],
			};
		case 'List':
			return {
				plugin: {
					kind: ListKind['signoz/ListPanel'],
					spec: {
						selectFields: [{ name: 'timestamp' }, { name: 'body' }],
					},
				},
				queries: [logQuery()],
			};
		case 'Text':
			return {
				plugin: {
					kind: TextKind['signoz/TextPanel'],
					spec: {
						mode: TextMode.markdown,
						text: TEXT_BODIES[args.textSample],
						presentation: { textAlign: args.textAlign },
						headerOptions: args.hideHeader ? { hide: true } : {},
					},
				},
				queries: [],
			};
		case 'TopList':
			return {
				plugin: {
					kind: TopListKind['signoz/TopListPanel'],
					spec: {
						formatting,
						appearance: {
							barColor: TOP_LIST_BAR_COLOR,
							showRank: args.showRank,
							showShare: args.showShare,
						},
						thresholds: comparisonThresholds(args.thresholds, TABLE_THRESHOLD_VALUE),
					},
				},
				queries: [
					metricQuery(RequestType.scalar, {
						grouped: true,
						metricName: 'signoz_calls',
						spaceAggregation:
							args.topListAggregation === 'sum'
								? SpaceAggregation.sum
								: SpaceAggregation.p99,
					}),
				],
			};
		case 'TimeSeries':
		default:
			return {
				plugin: {
					kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
					spec: { axes, chartAppearance, formatting, legend, thresholds },
				},
				queries: timeSeriesQueries(args.secondaryAxes),
			};
	}
};
