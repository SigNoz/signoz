import {
	DashboardtypesComparisonOperatorDTO,
	DashboardtypesThresholdFormatDTO,
} from 'api/generated/services/sigNoz.schemas';
import { PanelMode } from 'lib/visualization/panels/types';
import type { PanelQueryData } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import { render, screen, userEvent } from 'tests/test-utils';

import type { PanelRendererProps } from '../../../types/rendererProps';
import TopListPanelRenderer from '../Renderer';
import {
	groupColumn,
	scalarResponse,
	topListPanel as panelWith,
	valueColumn,
} from './fixtures';
import { mockListLayout } from './mockListLayout';

function dataWith(rows: [string, number][]): PanelQueryData {
	return {
		response: scalarResponse([
			{
				queryName: 'A',
				columns: [groupColumn('service.name'), valueColumn()],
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
	openMenu: Interactions['openMenu'],
): Interactions => ({ openMenu, renderActions: jest.fn() });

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

	it('opens the actions for the clicked row', async () => {
		const user = userEvent.setup();
		const openMenu = jest.fn() as jest.MockedFunction<Interactions['openMenu']>;
		renderPanel({ interactions: interactionsWith(openMenu) });

		await user.pointer({
			keys: '[MouseLeft]',
			target: screen.getAllByTestId('top-list-row')[1],
			coords: { clientX: 10, clientY: 20 },
		});

		expect(openMenu).toHaveBeenCalledTimes(1);
		expect(openMenu.mock.calls[0][0]).toMatchObject({
			queryName: 'A',
			label: 'checkout',
		});
		expect(openMenu.mock.calls[0][1]).toStrictEqual({ x: 10, y: 20 });
	});

	it('anchors the actions under the row when opened from the keyboard', async () => {
		const user = userEvent.setup();
		const openMenu = jest.fn() as jest.MockedFunction<Interactions['openMenu']>;
		renderPanel({ interactions: interactionsWith(openMenu) });
		const row = screen.getAllByTestId('top-list-row')[0];
		jest
			.spyOn(row, 'getBoundingClientRect')
			.mockReturnValue({ left: 30, bottom: 60 } as DOMRect);

		row.focus();
		await user.keyboard('{Enter}');

		expect(openMenu.mock.calls[0][0]).toMatchObject({ label: 'payment' });
		expect(openMenu.mock.calls[0][1]).toStrictEqual({ x: 30, y: 60 });
	});

	it('moves focus between rows with the arrow keys', async () => {
		const user = userEvent.setup();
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
