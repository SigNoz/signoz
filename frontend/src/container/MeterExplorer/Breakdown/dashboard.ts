import {
	DashboardtypesLayoutEnvelopeGithubComPersesSpecGoDashboardGridLayoutSpecDTOKind as GridKind,
	DashboardtypesPanelKindDTO as PanelKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesBarChartPanelSpecDTOKind as BarChartKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesNumberPanelSpecDTOKind as NumberKind,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesBuilderQuerySpecDTOKind as BuilderQueryKind,
	DashboardtypesSourceDTO,
	DashboardtypesTimePreferenceDTO,
	MetrictypesSpaceAggregationDTO,
	MetrictypesTimeAggregationDTO,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	Querybuildertypesv5ReduceToDTO,
	Querybuildertypesv5RequestTypeDTO as RequestType,
	TelemetrytypesSourceDTO,
	type DashboardtypesGettableDashboardV2DTO,
	type DashboardtypesLayoutDTO,
	type DashboardtypesPanelDTO,
	type DashboardtypesQueryDTO,
} from 'api/generated/services/sigNoz.schemas';
import { UniversalYAxisUnit } from 'components/YAxisUnitSelector/types';
import { GRID_COLS } from 'pages/DashboardPage/DashboardContainer/patchOps';

/** Persisted per-dashboard state keys on it; server ids are UUIDs, so a slug never collides. */
export const COST_METER_DASHBOARD_ID = 'cost-meter-breakdown';

const BYTES = UniversalYAxisUnit.BYTES_IEC;
const COUNT = UniversalYAxisUnit.MISC_SHORT;

const TOTAL_PANEL_SIZE = { width: 4, height: 3 };
const HOURLY_PANEL_SIZE = { width: 6, height: 6 };

interface MeterPanel {
	id: string;
	name: string;
	metric: string;
	unit: typeof BYTES | typeof COUNT;
}

interface MeterSection {
	title: string;
	/** Window totals as numbers; otherwise hourly bars. */
	isTotal?: boolean;
	panels: MeterPanel[];
}

const SECTIONS: MeterSection[] = [
	{
		title: 'Total',
		isTotal: true,
		panels: [
			{
				id: 'total-log-size',
				name: 'Total size of log records ingested',
				metric: 'signoz.meter.log.size',
				unit: BYTES,
			},
			{
				id: 'total-span-size',
				name: 'Total size of spans ingested',
				metric: 'signoz.meter.span.size',
				unit: BYTES,
			},
			{
				id: 'total-metric-datapoints',
				name: 'Total metric datapoints ingested',
				metric: 'signoz.meter.metric.datapoint.count',
				unit: COUNT,
			},
		],
	},
	{
		title: 'Logs',
		panels: [
			{
				id: 'log-count',
				name: 'Count of log records ingested',
				metric: 'signoz.meter.log.count',
				unit: COUNT,
			},
			{
				id: 'log-size',
				name: 'Size of log records ingested',
				metric: 'signoz.meter.log.size',
				unit: BYTES,
			},
		],
	},
	{
		title: 'Traces',
		panels: [
			{
				id: 'span-count',
				name: 'Count of spans ingested',
				metric: 'signoz.meter.span.count',
				unit: COUNT,
			},
			{
				id: 'span-size',
				name: 'Size of spans ingested',
				metric: 'signoz.meter.span.size',
				unit: BYTES,
			},
		],
	},
	{
		title: 'Metrics',
		panels: [
			{
				id: 'metric-datapoints',
				name: 'Count of metric datapoints ingested',
				metric: 'signoz.meter.metric.datapoint.count',
				unit: COUNT,
			},
		],
	},
];

/** The explorer whose records a panel meters; metric datapoints have none. */
export function meteredSignalOf(panelId: string): 'logs' | 'traces' | null {
	const metric = SECTIONS.flatMap((section) => section.panels).find(
		(panel) => panel.id === panelId,
	)?.metric;
	if (metric?.startsWith('signoz.meter.log.')) {
		return 'logs';
	}
	if (metric?.startsWith('signoz.meter.span.')) {
		return 'traces';
	}
	return null;
}

const buildMeterQuery = (
	{ metric, unit }: MeterPanel,
	kind: RequestType,
): DashboardtypesQueryDTO => ({
	kind,
	spec: {
		plugin: {
			kind: BuilderQueryKind['signoz/BuilderQuery'],
			spec: {
				name: 'A',
				signal: MetricSignal.metrics,
				source: TelemetrytypesSourceDTO.meter,
				aggregations: [
					{
						metricName: metric,
						timeAggregation: MetrictypesTimeAggregationDTO.increase,
						spaceAggregation: MetrictypesSpaceAggregationDTO.sum,
						reduceTo: Querybuildertypesv5ReduceToDTO.sum,
					},
				],
				legend: unit === BYTES ? 'size' : 'count',
			},
		},
	},
});

const buildMeterPanel = (
	panel: MeterPanel,
	isTotal: boolean,
): DashboardtypesPanelDTO => ({
	kind: PanelKind.Panel,
	spec: {
		display: { name: panel.name },
		plugin: isTotal
			? {
					kind: NumberKind['signoz/NumberPanel'],
					spec: {
						formatting: { unit: panel.unit },
						visualization: {
							timePreference: DashboardtypesTimePreferenceDTO.global_time,
						},
					},
				}
			: {
					kind: BarChartKind['signoz/BarChartPanel'],
					spec: {
						formatting: { unit: panel.unit },
						visualization: { stackedBarChart: false },
					},
				},
		queries: [
			buildMeterQuery(
				panel,
				isTotal ? RequestType.scalar : RequestType.time_series,
			),
		],
	},
});

const buildGridLayout = ({
	title,
	isTotal,
	panels,
}: MeterSection): DashboardtypesLayoutDTO => {
	const { width, height } = isTotal ? TOTAL_PANEL_SIZE : HOURLY_PANEL_SIZE;
	const perRow = GRID_COLS / width;

	return {
		kind: GridKind.Grid,
		spec: {
			display: { title },
			items: panels.map((panel, index) => ({
				x: (index % perRow) * width,
				y: Math.floor(index / perRow) * height,
				width,
				height,
				content: { $ref: `#/spec/panels/${panel.id}` },
			})),
		},
	};
};

export const COST_METER_DASHBOARD: DashboardtypesGettableDashboardV2DTO = {
	id: COST_METER_DASHBOARD_ID,
	orgId: '',
	name: 'cost-meter-breakdown',
	schemaVersion: 'v6',
	source: DashboardtypesSourceDTO.system,
	locked: true,
	tags: [],
	spec: {
		display: {
			name: 'Cost Meter Breakdown',
			description:
				'Logs, spans and metric datapoints ingested, from the signoz.meter.* metrics. Aggregated hourly; billing is calculated in UTC.',
		},
		variables: [],
		layouts: SECTIONS.map(buildGridLayout),
		panels: Object.fromEntries(
			SECTIONS.flatMap(({ isTotal = false, panels }) =>
				panels.map((panel) => [panel.id, buildMeterPanel(panel, isTotal)]),
			),
		),
	},
};
