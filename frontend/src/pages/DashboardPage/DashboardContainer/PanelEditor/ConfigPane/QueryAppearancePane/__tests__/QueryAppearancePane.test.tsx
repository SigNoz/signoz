import { useState } from 'react';
import {
	type DashboardtypesAreaChartPanelSpecDTO,
	DashboardtypesLineInterpolationDTO,
	DashboardtypesLineStyleDTO,
	DashboardtypesPanelKindDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesAreaChartPanelSpecDTOKind as AreaChartKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	type DashboardtypesPanelSpecDTO,
	type DashboardtypesQueryDTO,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5CompositeQueryDTOKind as CompositeQueryKind,
	DashboardtypesStackModeDTO,
	type DashboardtypesTimeSeriesPanelSpecDTO,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType as BuilderQueryType,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	axesOf,
	secondaryAxisOf,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/__tests__/fixtures';
import { getPluginSlice } from 'pages/DashboardPage/DashboardContainer/Panels/utils/pluginSlice';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	within,
} from 'tests/test-utils';
import { EQueryType } from 'types/common/dashboard';

import ConfigPane from '../../ConfigPane';

jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardEventMeta',
	() => ({
		useDashboardEventMeta: (): {
			dashboardId: string;
			dashboardName: string;
		} => ({ dashboardId: 'dash-1', dashboardName: 'Infra overview' }),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardVariableNames',
	() => ({ useDashboardVariableNames: (): string[] => [] }),
);

type OnChangeSpec = (next: DashboardtypesPanelSpecDTO) => void;

const queriesNamed = (...names: string[]): DashboardtypesQueryDTO[] => [
	{
		kind: Querybuildertypesv5RequestTypeDTO.time_series,
		spec: {
			plugin: {
				kind: CompositeQueryKind['signoz/CompositeQuery'],
				spec: {
					queries: names.map((name) => ({
						type: BuilderQueryType.builder_query,
						spec: { name, signal: MetricSignal.metrics, legend: `Legend ${name}` },
					})),
				},
			},
		},
	},
];

const timeSeries = (
	spec: DashboardtypesTimeSeriesPanelSpecDTO,
): DashboardtypesPanelSpecDTO['plugin'] => ({
	kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
	spec,
});

const areaChart = (
	spec: DashboardtypesAreaChartPanelSpecDTO,
): DashboardtypesPanelSpecDTO['plugin'] => ({
	kind: AreaChartKind['signoz/AreaChartPanel'],
	spec,
});

const SOLID = { lineStyle: DashboardtypesLineStyleDTO.solid };
const DASHED = { lineStyle: DashboardtypesLineStyleDTO.dashed };

/** Renders the config pane over a stateful spec, its Chart appearance section open. */
async function setup(
	plugin: DashboardtypesPanelSpecDTO['plugin'],
	queries: DashboardtypesQueryDTO[],
): Promise<{
	user: ReturnType<typeof userEvent.setup>;
	/** The last written `chartAppearance`. */
	latest: () => unknown;
}> {
	const spec: DashboardtypesPanelSpecDTO = {
		display: { name: 'CPU' },
		plugin,
		queries,
	};
	const onChangeSpec = jest.fn() as jest.MockedFunction<OnChangeSpec>;

	function Harness(): JSX.Element {
		const [current, setCurrent] = useState(spec);
		return (
			<ConfigPane
				spec={current}
				savedSpec={spec}
				onChangeSpec={(next): void => {
					onChangeSpec(next);
					setCurrent(next);
				}}
				onChangePanelKind={jest.fn()}
				queryType={EQueryType.QUERY_BUILDER}
				legendSeries={[]}
				tableColumns={[]}
				panel={{ kind: DashboardtypesPanelKindDTO.Panel, spec }}
				panelId="panel-1"
			/>
		);
	}
	const user = userEvent.setup(NO_DELAY_USER_EVENT);
	render(<Harness />);
	await user.click(screen.getByTestId('config-section-chart-appearance'));
	return {
		user,
		latest: (): unknown =>
			onChangeSpec.mock.lastCall &&
			getPluginSlice(onChangeSpec.mock.lastCall[0], 'chartAppearance'),
	};
}

const pane = (): ReturnType<typeof within> =>
	within(screen.getByTestId('query-appearance-pane'));

const radio = (testId: string): HTMLElement =>
	within(pane().getByTestId(testId)).getByRole('radio');

describe('QueryAppearancePane', () => {
	it('gives one query its own style and shows it in the list', async () => {
		const { user, latest } = await setup(
			timeSeries({ chartAppearance: SOLID }),
			queriesNamed('A', 'B'),
		);
		expect(screen.getByTestId('query-appearance-summary-A')).toHaveTextContent(
			'Same as panel',
		);

		await user.click(screen.getByTestId('query-appearance-edit-A'));
		expect(pane().getByTestId('query-appearance-pane-title')).toHaveTextContent(
			'Legend A',
		);
		expect(radio('panel-editor-v2-line-style-solid')).toBeChecked();
		await user.click(radio('panel-editor-v2-line-style-dashed'));
		await user.click(pane().getByTestId('panel-editor-v2-show-points'));
		await user.click(screen.getByTestId('query-appearance-pane-save'));

		expect(latest()).toStrictEqual({
			...SOLID,
			queries: { A: { ...DASHED, showPoints: true } },
		});
		expect(screen.getByTestId('query-appearance-summary-A')).toHaveTextContent(
			'Dashed · Points',
		);
		expect(screen.getByTestId('query-appearance-summary-B')).toHaveTextContent(
			'Same as panel',
		);
	});

	it('pins the inherited value when it is picked', async () => {
		const { user, latest } = await setup(
			timeSeries({ chartAppearance: SOLID }),
			queriesNamed('A', 'B'),
		);

		await user.click(screen.getByTestId('query-appearance-edit-A'));
		await user.click(radio('panel-editor-v2-line-style-solid'));

		expect(latest()).toStrictEqual({ ...SOLID, queries: { A: SOLID } });
	});

	it('puts one field, then all of them, back on the panel default', async () => {
		const { user, latest } = await setup(
			timeSeries({
				chartAppearance: {
					...SOLID,
					queries: {
						A: {
							...DASHED,
							lineInterpolation: DashboardtypesLineInterpolationDTO.linear,
							showPoints: true,
						},
					},
				},
			}),
			queriesNamed('A', 'B'),
		);
		await user.click(screen.getByTestId('query-appearance-edit-A'));

		await user.click(pane().getAllByTestId('config-field-reset')[0]);
		expect(latest()).toStrictEqual({
			...SOLID,
			queries: {
				A: {
					lineInterpolation: DashboardtypesLineInterpolationDTO.linear,
					showPoints: true,
				},
			},
		});

		await user.click(screen.getByTestId('query-appearance-reset-all'));
		expect(latest()).toStrictEqual(SOLID);
		expect(
			screen.queryByTestId('query-appearance-reset-all'),
		).not.toBeInTheDocument();
	});

	it('asks before Back drops an edit, and drops it', async () => {
		const { user, latest } = await setup(
			timeSeries({ chartAppearance: { showPoints: true } }),
			queriesNamed('A', 'B'),
		);
		await user.click(screen.getByTestId('query-appearance-edit-B'));
		// Off is an override here, though an unset switch reads the same.
		await user.click(pane().getByTestId('panel-editor-v2-show-points'));
		expect(latest()).toStrictEqual({
			showPoints: true,
			queries: { B: { showPoints: false } },
		});

		await user.click(screen.getByTestId('query-appearance-pane-back'));
		await user.click(
			await screen.findByTestId('query-appearance-pane-discard-prompt-confirm'),
		);

		expect(latest()).toStrictEqual({ showPoints: true });
		expect(screen.queryByTestId('query-appearance-pane')).not.toBeInTheDocument();
	});

	it("leaves a stacked query's curve and gaps to the panel", async () => {
		const { user } = await setup(
			areaChart({
				visualization: { stack: DashboardtypesStackModeDTO.normal },
				axes: axesOf({ secondary: [secondaryAxisOf({ id: 'x', series: ['B'] })] }),
			}),
			queriesNamed('A', 'B'),
		);

		await user.click(screen.getByTestId('query-appearance-edit-A'));
		expect(radio('panel-editor-v2-line-interpolation-linear')).toBeDisabled();
		expect(radio('panel-editor-v2-span-gaps-threshold')).toBeDisabled();
		expect(radio('panel-editor-v2-line-style-dashed')).toBeEnabled();
		await user.click(pane().getAllByTestId('query-appearance-edit-panel')[0]);

		// B draws on an axis that does not stack.
		await user.click(screen.getByTestId('query-appearance-edit-B'));
		expect(radio('panel-editor-v2-line-interpolation-linear')).toBeEnabled();
	});

	it('lists the queries only when there is something to tell apart', async () => {
		await setup(timeSeries({ chartAppearance: SOLID }), queriesNamed('A'));

		expect(screen.queryByTestId('query-appearance-list')).not.toBeInTheDocument();
	});

	it('still lists the only query while it has its own style', async () => {
		await setup(
			timeSeries({ chartAppearance: { queries: { A: DASHED } } }),
			queriesNamed('A'),
		);

		expect(screen.getByTestId('query-appearance-edit-A')).toBeInTheDocument();
	});

	it('cuts a long list, counting the customized queries it hides', async () => {
		const { user } = await setup(
			timeSeries({ chartAppearance: { queries: { F: DASHED } } }),
			queriesNamed('A', 'B', 'C', 'D', 'E', 'F'),
		);
		expect(screen.getAllByTestId(/^query-appearance-edit-/)).toHaveLength(4);
		expect(screen.getByTestId('query-appearance-show-more')).toHaveTextContent(
			'Show 2 more · 1 customized',
		);

		await user.click(screen.getByTestId('query-appearance-show-more'));

		expect(screen.getAllByTestId(/^query-appearance-edit-/)).toHaveLength(6);
	});
});
