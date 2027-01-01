import { useState } from 'react';
import {
	type DashboardtypesPanelDTO,
	DashboardtypesPanelKindDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	type DashboardtypesPanelSpecDTO,
	type DashboardtypesQueryDTO,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5CompositeQueryDTOKind as CompositeQueryKind,
	DashboardtypesLineStyleDTO,
	DashboardtypesPrecisionOptionDTO,
	type DashboardtypesTimeSeriesPanelSpecDTO,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType as BuilderQueryType,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	axesOf,
	secondaryAxisOf,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/__tests__/fixtures';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';
import { EQueryType } from 'types/common/dashboard';

import ConfigPane from '../../ConfigPane';
import { AXIS_OPEN_REASON } from '../../constants';
import {
	ADD_AXIS_BLOCKED_HINT,
	NO_SERIES_HINT,
} from '../../sections/AxesSection/options';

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

const ONE_SECONDARY: DashboardtypesTimeSeriesPanelSpecDTO = {
	formatting: { unit: 'ms' },
	chartAppearance: { lineStyle: DashboardtypesLineStyleDTO.solid },
	axes: axesOf({ secondary: [secondaryAxisOf({ id: 'a' })] }),
};

// `A` and `C` run; `B` is switched off.
const QUERIES: DashboardtypesQueryDTO[] = [
	{
		kind: Querybuildertypesv5RequestTypeDTO.time_series,
		spec: {
			plugin: {
				kind: CompositeQueryKind['signoz/CompositeQuery'],
				spec: {
					queries: [
						{
							type: BuilderQueryType.builder_query,
							spec: { name: 'A', signal: MetricSignal.metrics },
						},
						{
							type: BuilderQueryType.builder_query,
							spec: { name: 'B', signal: MetricSignal.metrics, disabled: true },
						},
						{
							type: BuilderQueryType.builder_query,
							spec: { name: 'C', signal: MetricSignal.metrics },
						},
					],
				},
			},
		},
	},
];

/** Renders the config pane over a stateful spec, its Axes section open. */
async function setup(
	pluginSpec: DashboardtypesTimeSeriesPanelSpecDTO,
	queries: DashboardtypesQueryDTO[] = [],
): Promise<{
	user: ReturnType<typeof userEvent.setup>;
	latest: () => unknown;
	onSaveBlockedChange: jest.Mock;
}> {
	const spec: DashboardtypesPanelSpecDTO = {
		display: { name: 'CPU' },
		plugin: { kind: TimeSeriesKind['signoz/TimeSeriesPanel'], spec: pluginSpec },
		queries,
	};
	const panel: DashboardtypesPanelDTO = {
		kind: DashboardtypesPanelKindDTO.Panel,
		spec,
	};
	const onChangeSpec = jest.fn() as jest.MockedFunction<OnChangeSpec>;
	const onSaveBlockedChange = jest.fn();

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
				panel={panel}
				panelId="panel-1"
				onSaveBlockedChange={onSaveBlockedChange}
			/>
		);
	}
	const user = userEvent.setup(NO_DELAY_USER_EVENT);
	render(<Harness />);
	await user.click(screen.getByTestId('config-section-axes'));
	return {
		user,
		onSaveBlockedChange,
		latest: (): unknown => onChangeSpec.mock.lastCall?.[0].plugin.spec,
	};
}

async function pickSeries(
	user: ReturnType<typeof userEvent.setup>,
	name: string,
): Promise<void> {
	await user.click(screen.getByTestId('secondary-axis-0-series'));
	await user.type(
		await screen.findByTestId('secondary-axis-0-series-search'),
		`${name}{Enter}`,
	);
	await user.keyboard('{Escape}');
}

const pane = (): ReturnType<typeof within> =>
	within(screen.getByTestId('axis-pane'));

describe('AxisPane', () => {
	it('saves a new axis only once it has a series', async () => {
		const { user, onSaveBlockedChange } = await setup({}, QUERIES);

		await user.click(screen.getByTestId('panel-editor-v2-add-axis'));
		expect(pane().getByTestId('axis-pane-title')).toHaveTextContent(
			'Secondary axis 1',
		);
		expect(onSaveBlockedChange).toHaveBeenLastCalledWith(AXIS_OPEN_REASON);
		expect(
			pane()
				.getAllByTestId(/^config-section-/)
				.map((section: HTMLElement) => section.getAttribute('data-testid')),
		).toStrictEqual(['config-section-formatting-&-units', 'config-section-axes']);

		await user.click(screen.getByTestId('axis-pane-save'));
		expect(screen.getByTestId('axis-pane')).toBeInTheDocument();
		expect(screen.getAllByText(NO_SERIES_HINT).length).toBeGreaterThan(0);

		await pickSeries(user, 'A');
		await user.click(screen.getByTestId('axis-pane-save'));

		expect(screen.queryByTestId('axis-pane')).not.toBeInTheDocument();
		expect(screen.getByTestId('secondary-axis-view-0')).toHaveTextContent('A');
		expect(onSaveBlockedChange).toHaveBeenLastCalledWith(undefined);
		// Taking A left the primary axis one series, so Add axis is off; focus would open its tooltip.
		expect(screen.getByTestId('panel-editor-v2-add-axis')).not.toHaveFocus();
		expect(screen.queryByText(ADD_AXIS_BLOCKED_HINT)).not.toBeInTheDocument();
	});

	it("leaves the primary axis's last series out of reach", async () => {
		const { user, latest } = await setup(
			{
				axes: axesOf({ secondary: [secondaryAxisOf({ id: 'a', series: ['A'] })] }),
			},
			QUERIES,
		);
		await user.click(screen.getByTestId('secondary-axis-edit-0'));

		await pickSeries(user, 'C');

		expect(latest()).toBeUndefined();
	});

	it.each(['back', 'discard'])('drops a new axis on %s', async (button) => {
		const { user } = await setup({}, QUERIES);

		await user.click(screen.getByTestId('panel-editor-v2-add-axis'));
		await user.click(screen.getByTestId(`axis-pane-${button}`));

		expect(screen.queryByTestId('axis-pane')).not.toBeInTheDocument();
		expect(screen.queryByTestId('secondary-axis-view-0')).not.toBeInTheDocument();
	});

	it('asks before Back drops a secondary axis edit', async () => {
		const { user, latest } = await setup(ONE_SECONDARY);

		await user.click(screen.getByTestId('secondary-axis-edit-0'));
		await user.click(screen.getByTestId('secondary-axis-0-decimals-3'));
		expect(latest()).toStrictEqual({
			...ONE_SECONDARY,
			axes: axesOf({
				secondary: [
					secondaryAxisOf({
						id: 'a',
						decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_3,
					}),
				],
			}),
		});

		await user.click(screen.getByTestId('axis-pane-back'));
		await user.click(
			await screen.findByTestId('axis-pane-discard-prompt-cancel'),
		);
		expect(latest()).toMatchObject({
			axes: { secondary: [{ decimalPrecision: '3' }] },
		});

		await user.click(screen.getByTestId('axis-pane-back'));
		await user.click(
			await screen.findByTestId('axis-pane-discard-prompt-confirm'),
		);
		expect(latest()).toStrictEqual(ONE_SECONDARY);
		await waitFor(() =>
			expect(screen.getByTestId('secondary-axis-edit-0')).toHaveFocus(),
		);
	});

	it('drops an edit from Discard without asking', async () => {
		const { user, latest } = await setup(ONE_SECONDARY);

		await user.click(screen.getByTestId('secondary-axis-edit-0'));
		await user.click(screen.getByTestId('secondary-axis-0-decimals-3'));
		await user.click(screen.getByTestId('axis-pane-discard'));

		expect(latest()).toStrictEqual(ONE_SECONDARY);
		expect(screen.queryByTestId('axis-pane')).not.toBeInTheDocument();
	});

	it('goes back without asking once an edit is undone by hand', async () => {
		const { user } = await setup(ONE_SECONDARY);

		await user.click(screen.getByTestId('secondary-axis-edit-0'));
		await user.click(screen.getByTestId('secondary-axis-0-decimals-3'));
		await user.click(screen.getByTestId('secondary-axis-0-decimals-2'));
		await user.click(screen.getByTestId('axis-pane-back'));

		expect(screen.queryByTestId('axis-pane')).not.toBeInTheDocument();
	});

	it("keeps a disabled query's series when another is picked", async () => {
		const { user, latest } = await setup(
			{
				axes: axesOf({ secondary: [secondaryAxisOf({ id: 'a', series: ['B'] })] }),
			},
			QUERIES,
		);
		await user.click(screen.getByTestId('secondary-axis-edit-0'));

		await pickSeries(user, 'A');

		expect(latest()).toMatchObject({
			axes: { secondary: [{ series: ['A', 'B'] }] },
		});
	});

	it('edits the primary axis in the same pane and undoes every slice on Back', async () => {
		const { user, latest } = await setup(ONE_SECONDARY);

		await user.click(screen.getByTestId('primary-axis-edit-0'));
		expect(pane().getByTestId('axis-pane-title')).toHaveTextContent(
			'Primary axis',
		);
		expect(
			pane().queryByTestId('panel-editor-v2-add-axis'),
		).not.toBeInTheDocument();
		expect(
			pane().queryByTestId('panel-editor-v2-line-style'),
		).not.toBeInTheDocument();

		await user.click(
			pane().getByTestId('panel-editor-v2-axis-side-button-right'),
		);
		await user.click(pane().getByTestId('panel-editor-v2-decimals-3'));
		expect(latest()).toStrictEqual({
			formatting: { unit: 'ms', decimalPrecision: '3' },
			chartAppearance: { lineStyle: 'solid' },
			axes: { side: 'right', secondary: ONE_SECONDARY.axes?.secondary },
		});

		await user.click(screen.getByTestId('axis-pane-back'));
		await user.click(
			await screen.findByTestId('axis-pane-discard-prompt-confirm'),
		);
		expect(latest()).toStrictEqual(ONE_SECONDARY);
	});
});
