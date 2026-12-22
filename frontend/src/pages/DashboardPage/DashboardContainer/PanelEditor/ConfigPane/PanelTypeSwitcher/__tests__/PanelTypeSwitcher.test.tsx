import { render, screen, userEvent } from 'tests/test-utils';
import { getPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/registry';

import PanelTypeSwitcher from '../PanelTypeSwitcher';
import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import { EQueryType } from 'types/common/dashboard';

const OPTIONS = [
	{ kind: 'signoz/TimeSeriesPanel', displayName: 'Time Series' },
	{ kind: 'signoz/NumberPanel', displayName: 'Number' },
	{ kind: 'signoz/TablePanel', displayName: 'Table' },
	{ kind: 'signoz/BarChartPanel', displayName: 'Bar Chart' },
	{ kind: 'signoz/AreaChartPanel', displayName: 'Area' },
	{ kind: 'signoz/PieChartPanel', displayName: 'Pie Chart' },
	{ kind: 'signoz/HistogramPanel', displayName: 'Histogram', isRetired: true },
	{ kind: 'signoz/ListPanel', displayName: 'List' },
	{ kind: 'signoz/TextPanel', displayName: 'Text' },
].map((option) => ({ ...option, icon: (): null => null }));

// Stub the registry so the test doesn't pull in the real renderers and chart libs.
jest.mock('pages/DashboardPage/DashboardContainer/Panels/registry', () => ({
	getPanelDefinition: jest.fn(),
	get PANEL_OPTIONS(): unknown {
		return OPTIONS;
	},
}));

const mockGetPanelDefinition = getPanelDefinition as unknown as jest.Mock;

// Query-type support per kind: List is Query-Builder-only; Table/Pie drop PromQL.
const SUPPORTED_QUERY_TYPES: Record<string, EQueryType[]> = {
	'signoz/ListPanel': [EQueryType.QUERY_BUILDER],
	'signoz/TablePanel': [EQueryType.QUERY_BUILDER, EQueryType.CLICKHOUSE],
	'signoz/PieChartPanel': [EQueryType.QUERY_BUILDER, EQueryType.CLICKHOUSE],
};

type User = ReturnType<typeof userEvent.setup>;

async function renderSwitcher(
	props: Partial<Parameters<typeof PanelTypeSwitcher>[0]> = {},
): Promise<{ onChange: jest.Mock; user: User }> {
	// The open drawer sets `pointer-events: none` on the body.
	const user = userEvent.setup();
	const onChange = jest.fn();
	render(
		<PanelTypeSwitcher
			panelKind="signoz/TimeSeriesPanel"
			queryType={EQueryType.QUERY_BUILDER}
			onChange={onChange}
			{...props}
		/>,
	);
	await user.click(screen.getByTestId('panel-editor-v2-type-switcher'));
	return { onChange, user };
}

function disabledKinds(): (string | undefined)[] {
	return screen
		.queryAllByTestId(/^panel-type-signoz\//)
		.filter((el) => el.getAttribute('aria-disabled') === 'true')
		.map((el) => el.getAttribute('data-testid')?.replace('panel-type-', ''));
}

describe('PanelTypeSwitcher', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		// List supports only logs/traces; every other kind also supports metrics.
		// Query-type support comes from SUPPORTED_QUERY_TYPES (all three by default).
		mockGetPanelDefinition.mockImplementation((kind: string) => {
			const signals =
				kind === 'signoz/ListPanel'
					? ['logs', 'traces']
					: ['metrics', 'logs', 'traces'];
			const queryTypes = SUPPORTED_QUERY_TYPES[kind] ?? [
				EQueryType.QUERY_BUILDER,
				EQueryType.CLICKHOUSE,
				EQueryType.PROM,
			];
			return {
				...OPTIONS.find((option) => option.kind === kind),
				mode: kind === 'signoz/TextPanel' ? 'static' : 'query',
				supportedQueryTypesKindMap: Object.fromEntries(
					queryTypes.map((queryType) => [
						queryType,
						queryType === EQueryType.QUERY_BUILDER
							? { kind: 'signal', signals }
							: { kind: 'signal-less' },
					]),
				),
			};
		});
	});

	it('shows the current type and switches to the chosen one', async () => {
		const { onChange, user } = await renderSwitcher();

		expect(screen.getByTestId('panel-editor-v2-type-switcher')).toHaveTextContent(
			'Time SeriesChange',
		);
		await user.click(screen.getByTestId('panel-type-signoz/ListPanel'));

		expect(onChange).toHaveBeenCalledWith('signoz/ListPanel');
	});

	it('does not fire onChange when the current type is picked again', async () => {
		const { onChange, user } = await renderSwitcher();

		await user.click(screen.getByTestId('panel-type-signoz/TimeSeriesPanel'));

		expect(onChange).not.toHaveBeenCalled();
	});

	it('does not offer a retired type to a panel of another type', async () => {
		await renderSwitcher();

		expect(
			screen.queryByTestId('panel-type-signoz/HistogramPanel'),
		).not.toBeInTheDocument();
	});

	it('keeps a retired type on offer to a panel already of it', async () => {
		await renderSwitcher({ panelKind: 'signoz/HistogramPanel' });

		expect(
			screen.getByTestId('panel-type-signoz/HistogramPanel'),
		).toBeInTheDocument();
	});

	it('disables types whose supported signals exclude the current signal', async () => {
		const { onChange, user } = await renderSwitcher({
			signal: TelemetrytypesSignalDTO.metrics,
		});

		expect(disabledKinds()).toStrictEqual(['signoz/ListPanel']);
		await user.click(screen.getByTestId('panel-type-signoz/ListPanel'));
		expect(onChange).not.toHaveBeenCalled();
	});

	it('does not disable any type when the signal is unknown (builder, no signal)', async () => {
		await renderSwitcher();

		expect(disabledKinds()).toHaveLength(0);
	});

	it('disables Query-Builder-only kinds under PromQL even without a signal', async () => {
		await renderSwitcher({ queryType: EQueryType.PROM });

		expect(disabledKinds()).toStrictEqual(
			expect.arrayContaining([
				'signoz/ListPanel',
				'signoz/TablePanel',
				'signoz/PieChartPanel',
			]),
		);
		expect(disabledKinds()).not.toContain('signoz/TimeSeriesPanel');
		expect(disabledKinds()).not.toContain('signoz/TextPanel');
	});

	it('disables List under ClickHouse while Table/Pie stay enabled', async () => {
		await renderSwitcher({
			panelKind: 'signoz/TablePanel',
			queryType: EQueryType.CLICKHOUSE,
		});

		expect(disabledKinds()).toStrictEqual(['signoz/ListPanel']);
	});

	describe('revert', () => {
		it('is hidden while the type is the original one', async () => {
			await renderSwitcher({ originalPanelKind: 'signoz/TimeSeriesPanel' });

			expect(
				screen.queryByTestId('panel-editor-v2-type-revert'),
			).not.toBeInTheDocument();
		});

		it('switches back to the original type', async () => {
			const { onChange, user } = await renderSwitcher({
				panelKind: 'signoz/TablePanel',
				originalPanelKind: 'signoz/TimeSeriesPanel',
			});

			const revert = screen.getByTestId('panel-editor-v2-type-revert');
			expect(revert).toHaveTextContent('Revert to Time Series');
			await user.click(revert);

			expect(onChange).toHaveBeenCalledWith('signoz/TimeSeriesPanel');
		});

		it('is disabled when the original type no longer fits the query', async () => {
			await renderSwitcher({
				panelKind: 'signoz/TimeSeriesPanel',
				originalPanelKind: 'signoz/ListPanel',
				queryType: EQueryType.PROM,
			});

			expect(screen.getByTestId('panel-editor-v2-type-revert')).toHaveAttribute(
				'aria-disabled',
				'true',
			);
		});
	});
});
