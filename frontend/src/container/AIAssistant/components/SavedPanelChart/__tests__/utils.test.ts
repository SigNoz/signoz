import {
	DashboardtypesPanelKindDTO as PanelKindDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	DashboardtypesVariableEnvelopeGithubComSigNozSignozPkgTypesDashboardtypesListVariableSpecDTOKind as ListEnvelopeKind,
	DashboardtypesVariablePluginVariantGithubComSigNozSignozPkgTypesDashboardtypesCustomVariableSpecDTOKind as CustomPluginKind,
	Querybuildertypesv5VariableTypeDTO as VariableType,
	type DashboardtypesDashboardSpecDTO,
	type DashboardtypesPanelDTO,
	type DashboardtypesVariableDTO,
} from 'api/generated/services/sigNoz.schemas';

import type { SavedPanelCall } from '../types';
import { toChartSpec } from '../utils';

const WINDOW = { startMs: 1000, endMs: 2000 };

const panel = (name: string): DashboardtypesPanelDTO => ({
	kind: PanelKindDTO.Panel,
	spec: {
		display: { name },
		plugin: { kind: TimeSeriesKind['signoz/TimeSeriesPanel'], spec: {} },
		queries: [],
	},
});

const customVariable = (
	name: string,
	defaultValue: string | string[],
): DashboardtypesVariableDTO => ({
	kind: ListEnvelopeKind.ListVariable,
	spec: {
		name,
		display: { name },
		allowMultiple: true,
		allowAllValue: true,
		defaultValue,
		plugin: {
			kind: CustomPluginKind['signoz/CustomVariable'],
			spec: { customValue: 'prod,staging,dev' },
		},
	},
});

const dashboard = (
	overrides: Partial<DashboardtypesDashboardSpecDTO> = {},
): DashboardtypesDashboardSpecDTO => ({
	display: { name: 'Checkout' },
	layouts: [],
	panels: { latency: panel('p99 latency'), errors: panel('latency') },
	variables: [],
	...overrides,
});

const call = (input: Partial<SavedPanelCall['input']>): SavedPanelCall => ({
	input: { dashboardId: 'dash-1', panel: 'latency', ...input },
	window: WINDOW,
});

describe('toChartSpec', () => {
	it.each([
		['its id before a title that matches', 'latency', 'p99 latency'],
		['its title in any case', ' P99 Latency ', 'p99 latency'],
	])('finds the panel by %s', (_name, name, title) => {
		const chart = toChartSpec('chart-1', call({ panel: name }), dashboard());

		expect(chart?.panel.spec.display.name).toBe(title);
		expect(chart?.window).toStrictEqual(WINDOW);
	});

	it('returns null for a panel the dashboard no longer has', () => {
		expect(
			toChartSpec('chart-1', call({ panel: 'gone' }), dashboard()),
		).toBeNull();
	});

	it('queries the passed variables, and saved defaults for the rest', () => {
		const chart = toChartSpec(
			'chart-1',
			call({ variables: { env: ['prod', 'staging'] } }),
			dashboard({
				variables: [
					customVariable('env', 'dev'),
					customVariable('region', ['staging']),
					customVariable('tier', '__ALL__'),
				],
			}),
		);

		expect(chart?.variables).toStrictEqual({
			env: { type: VariableType.custom, value: ['prod', 'staging'] },
			region: { type: VariableType.custom, value: ['staging'] },
			tier: { type: VariableType.custom, value: ['prod', 'staging', 'dev'] },
		});
	});
});
