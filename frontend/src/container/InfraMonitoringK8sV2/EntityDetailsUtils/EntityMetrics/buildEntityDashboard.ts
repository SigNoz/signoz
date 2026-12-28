import {
	DashboardtypesLayoutEnvelopeGithubComPersesSpecGoDashboardGridLayoutSpecDTOKind as GridKind,
	DashboardtypesPanelKindDTO as PanelKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTablePanelSpecDTOKind as TableKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	DashboardtypesSourceDTO,
	type DashboardtypesGettableDashboardV2DTO,
	type DashboardtypesPanelDTO,
} from 'api/generated/services/sigNoz.schemas';
import { DOCS_BASE_URL } from 'constants/app';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { K8sDetailsWidgetInfo } from 'container/InfraMonitoringK8sV2/Base/types';
import { GetQueryResultsProps } from 'lib/dashboard/getQueryResults';
import { GRID_COLS } from 'pages/DashboardPage/DashboardContainer/patchOps';
import { toPerses } from 'pages/DashboardPage/DashboardContainer/queryV5/persesQueryAdapters';

const PANELS_PER_ROW = 2;
const PANEL_WIDTH = GRID_COLS / PANELS_PER_ROW;
const PANEL_HEIGHT = 7;

const slugOf = (title: string): string =>
	title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

const describe = ({ description, docPath }: K8sDetailsWidgetInfo): string =>
	[description, docPath && `[Learn more](${DOCS_BASE_URL}/docs${docPath})`]
		.filter(Boolean)
		.join(' ');

const buildPanel = (
	widget: K8sDetailsWidgetInfo,
	{ query, graphType }: GetQueryResultsProps,
): DashboardtypesPanelDTO => ({
	kind: PanelKind.Panel,
	spec: {
		display: { name: widget.title, description: describe(widget) },
		links: [],
		plugin:
			graphType === PANEL_TYPES.TABLE
				? { kind: TableKind['signoz/TablePanel'], spec: {} }
				: {
						kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
						spec: { formatting: { unit: widget.yAxisUnit } },
					},
		queries: toPerses(query, graphType),
	},
});

/** An entity's charts as a dashboard; `payloads` pairs with `widgets` by index. */
export function buildEntityDashboard(
	id: string,
	widgets: K8sDetailsWidgetInfo[],
	payloads: GetQueryResultsProps[],
): DashboardtypesGettableDashboardV2DTO {
	// Column widths and hidden series persist by panel id alone, so it carries the dashboard's.
	const panelIds = widgets.map(({ title }) => `${id}-${slugOf(title)}`);

	return {
		id,
		orgId: '',
		name: id,
		schemaVersion: 'v6',
		source: DashboardtypesSourceDTO.system,
		locked: true,
		tags: [],
		spec: {
			display: { name: id },
			variables: [],
			layouts: [
				{
					kind: GridKind.Grid,
					spec: {
						items: panelIds.map((panelId, index) => ({
							x: (index % PANELS_PER_ROW) * PANEL_WIDTH,
							y: Math.floor(index / PANELS_PER_ROW) * PANEL_HEIGHT,
							width: PANEL_WIDTH,
							height: PANEL_HEIGHT,
							content: { $ref: `#/spec/panels/${panelId}` },
						})),
					},
				},
			],
			panels: Object.fromEntries(
				widgets.map((widget, index) => [
					panelIds[index],
					buildPanel(widget, payloads[index]),
				]),
			),
		},
	};
}
