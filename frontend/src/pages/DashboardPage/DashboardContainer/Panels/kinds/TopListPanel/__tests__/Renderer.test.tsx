import {
	DashboardtypesComparisonOperatorDTO,
	DashboardtypesThresholdFormatDTO,
} from 'api/generated/services/sigNoz.schemas';
import { PanelMode } from 'lib/visualization/panels/types';
import type { PanelQueryData } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import type { PanelRendererProps } from '../../../types/rendererProps';
import TopListPanelRenderer from '../Renderer';
import {
	groupColumn,
	scalarResponse,
	topListPanel as panelWith,
	valueColumn,
} from './fixtures';
import { mockListLayout } from './mockListLayout';

function dataWith(rows: [string, number][], queryName = 'A'): PanelQueryData {
	return {
		response: scalarResponse([
			{
				queryName,
				columns: [
					groupColumn('service.name'),
					valueColumn('__result', 0, queryName),
				],
				data: rows,
			},
		]),
		requestPayload: undefined,
		legendMap: {},
	};
}

const SERVICES: [string, number][] = [
	['checkout', 50],
	['payment', 100],
	['auth', 25],
];

function renderPanel(
	props: Partial<PanelRendererProps<'signoz/TopListPanel'>>,
): ReturnType<typeof render> {
	return render(
		<TopListPanelRenderer
			panel={panelWith({})}
			data={dataWith(SERVICES)}
			isFetching={false}
			error={null}
			panelId="panel-1"
			panelMode={PanelMode.DASHBOARD_VIEW}
			{...props}
		/>,
	);
}

type Interactions = NonNullable<
	PanelRendererProps<'signoz/TopListPanel'>['interactions']
>;

const interactionsWith = (
	renderActions: Interactions['renderActions'],
): Interactions => ({
	hasActions: ({ queryName }) => queryName === 'A',
	openMenu: jest.fn(),
	renderActions,
});

const rowLabels = (): string[] =>
	screen
		.getAllByTestId('top-list-item')
		.map((item) => item.getAttribute('aria-label') ?? '');

mockListLayout();

describe('TopListPanelRenderer', () => {
	it('ranks rows by value with bars relative to the largest value', () => {
		renderPanel({});

		expect(rowLabels()).toStrictEqual([
			'payment: 100',
			'checkout: 50',
			'auth: 25',
		]);
		expect(
			screen.getAllByTestId('top-list-row-fill').map((fill) => fill.style.width),
		).toStrictEqual(['100%', '50%', '25%']);
	});

	it('formats values with the panel unit', () => {
		renderPanel({ panel: panelWith({ formatting: { unit: 'ms' } }) });

		expect(screen.getAllByTestId('top-list-row-value')[0]).toHaveTextContent(
			'100 ms',
		);
	});

	it('recolours the bar for a background threshold and the value for a text threshold', () => {
		renderPanel({
			panel: panelWith({
				thresholds: [
					{
						color: '#F1575F',
						operator: DashboardtypesComparisonOperatorDTO.above,
						value: 90,
						format: DashboardtypesThresholdFormatDTO.background,
					},
					{
						color: '#F5B225',
						operator: DashboardtypesComparisonOperatorDTO.above,
						value: 40,
						format: DashboardtypesThresholdFormatDTO.text,
					},
				],
			}),
		});

		const [paymentFill, checkoutFill] =
			screen.getAllByTestId('top-list-row-fill');
		const [paymentValue, checkoutValue] =
			screen.getAllByTestId('top-list-row-value');
		expect(paymentFill.style.getPropertyValue('--fill-color')).toBe('#F1575F');
		expect(paymentValue.style.color).toBe('');
		expect(checkoutValue).toHaveStyle({ color: '#F5B225' });
		expect(checkoutFill.style.getPropertyValue('--fill-color')).toBe('');
	});

	it('docks the clicked row actions under its pinned tooltip', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const renderActions = jest.fn<
			ReturnType<Interactions['renderActions']>,
			Parameters<Interactions['renderActions']>
		>(() => <span data-testid="docked" />);
		renderPanel({ interactions: interactionsWith(renderActions) });

		await user.click(screen.getAllByTestId('top-list-row')[1]);

		await expect(screen.findByTestId('docked')).resolves.toBeInTheDocument();
		expect(renderActions.mock.calls.at(-1)?.[0]).toMatchObject({
			queryName: 'A',
			label: 'checkout',
		});
	});

	it('takes no click on a formula, which has no actions', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderPanel({
			data: dataWith(SERVICES, 'F1'),
			interactions: interactionsWith(jest.fn()),
		});

		await user.click(screen.getAllByTestId('top-list-row')[0]);

		expect(screen.getByTestId('top-list')).toHaveAttribute(
			'data-pinned',
			'false',
		);
		expect(screen.queryByTestId('chart-tooltip-footer')).not.toBeInTheDocument();
	});

	it('pins from the keyboard too', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const renderActions = jest.fn<
			ReturnType<Interactions['renderActions']>,
			Parameters<Interactions['renderActions']>
		>(() => <span data-testid="docked" />);
		renderPanel({ interactions: interactionsWith(renderActions) });

		screen.getAllByTestId('top-list-row')[0].focus();
		await user.keyboard('{Enter}');

		await expect(screen.findByTestId('docked')).resolves.toBeInTheDocument();
		expect(renderActions.mock.calls.at(-1)?.[0]).toMatchObject({
			label: 'payment',
		});
	});

	it('moves focus between rows with the arrow keys', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderPanel({ interactions: interactionsWith(jest.fn()) });
		const rows = screen.getAllByTestId('top-list-row');
		rows[0].focus();

		await user.keyboard('{ArrowDown}');
		expect(rows[1]).toHaveFocus();

		await user.keyboard('{ArrowUp}');
		expect(rows[0]).toHaveFocus();
	});

	it('renders No Data when the query returns no rows', () => {
		renderPanel({ data: dataWith([]) });

		expect(screen.getByTestId('panel-no-data')).toBeInTheDocument();
		expect(screen.queryByTestId('top-list')).not.toBeInTheDocument();
	});
});
