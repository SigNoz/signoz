import { render, screen, userEvent, within } from 'tests/test-utils';

import ChartTooltip from '../ChartTooltip';
import type { TooltipModel, TooltipRow } from '../model';

const row = (id: string, overrides: Partial<TooltipRow> = {}): TooltipRow => ({
	id,
	label: id,
	value: '1',
	color: '#f00',
	...overrides,
});

function renderTooltip(
	model: TooltipModel,
	props: Partial<React.ComponentProps<typeof ChartTooltip>> = {},
): void {
	render(
		<ChartTooltip
			model={model}
			isPinned={false}
			onDismiss={jest.fn()}
			{...props}
		/>,
	);
}

describe('ChartTooltip', () => {
	it('draws the header with its partial mark, the subtitle and the filter chip', () => {
		renderTooltip({
			header: {
				title: '17:17:35',
				partial: true,
				subtitle: 'Metrics · latency',
				filter: { label: 'checkout', color: '#0f0' },
			},
			sections: [],
		});

		expect(screen.getByTestId('chart-tooltip-title')).toHaveTextContent(
			'17:17:35',
		);
		expect(screen.getByTestId('chart-tooltip-partial')).toHaveTextContent(
			'(partial)',
		);
		expect(screen.getByTestId('chart-tooltip-subtitle')).toHaveTextContent(
			'Metrics · latency',
		);
		expect(screen.getByTestId('chart-tooltip-filter')).toHaveTextContent(
			'checkout',
		);
	});

	it('badges a pinned tooltip in the header, or on the summary when there is no header', () => {
		const { unmount } = render(
			<ChartTooltip
				model={{ header: { title: 'now' }, sections: [] }}
				isPinned
				onDismiss={jest.fn()}
			/>,
		);
		expect(screen.getByTestId('chart-tooltip-status')).toHaveTextContent(
			'Pinned',
		);
		expect(screen.getByTestId('uplot-tooltip-container')).toHaveAttribute(
			'data-pinned',
			'true',
		);
		unmount();

		renderTooltip(
			{ summary: { label: '10 ms – 20 ms', value: '10' }, sections: [] },
			{ isPinned: true },
		);
		expect(screen.getByTestId('chart-tooltip-status')).toBeInTheDocument();
		expect(screen.getByTestId('chart-tooltip-summary-value')).toHaveTextContent(
			'10',
		);
	});

	it('floats the hovered row to the top and leaves it out of the list below', () => {
		renderTooltip({
			active: row('cart', { value: '4' }),
			sections: [
				{
					id: 's',
					rows: [row('checkout', { value: '6' }), row('cart', { value: '4' })],
				},
			],
		});

		expect(screen.getByTestId('chart-tooltip-active')).toHaveTextContent('cart4');
		const rows = within(screen.getByTestId('chart-tooltip-rows')).getAllByTestId(
			'chart-tooltip-row',
		);
		expect(rows.map((r) => r.textContent)).toStrictEqual(['checkout6']);
	});

	it('draws column headings, section titles and a row extra', () => {
		renderTooltip({
			sections: [
				{
					id: 'contribution',
					title: 'ms',
					columns: ['Group', 'Contribution'],
					rows: [row('a', { extra: '45%' })],
				},
			],
		});

		expect(screen.getByTestId('chart-tooltip-section')).toHaveTextContent('ms');
		expect(screen.getByTestId('chart-tooltip-columns')).toHaveTextContent(
			'GroupContribution',
		);
		expect(screen.getByTestId('chart-tooltip-row-extra')).toHaveTextContent(
			'45%',
		);
	});

	it('makes rows buttons when given a click handler', async () => {
		const onRowClick = jest.fn();
		renderTooltip(
			{ sections: [{ id: 's', rows: [row('a', { data: 7 })] }] },
			{ onRowClick },
		);

		await userEvent.setup().click(screen.getByTestId('chart-tooltip-row-button'));

		expect(onRowClick).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'a', data: 7 }),
			expect.anything(),
		);
	});

	it('offers a search once pinned with many rows, and says when nothing matches', async () => {
		const rows = Array.from({ length: 12 }, (_, i) => row(`svc-${i}`));
		renderTooltip({ sections: [{ id: 's', rows }] }, { isPinned: true });
		const user = userEvent.setup();

		await user.type(
			screen.getByPlaceholderText('Search time series...'),
			'svc-1',
		);
		expect(screen.getAllByTestId('chart-tooltip-row')).toHaveLength(3);

		await user.clear(screen.getByPlaceholderText('Search time series...'));
		await user.type(
			screen.getByPlaceholderText('Search time series...'),
			'nothing',
		);
		expect(screen.getByTestId('chart-tooltip-empty')).toBeInTheDocument();
	});

	it('shows no search while hovering', () => {
		const rows = Array.from({ length: 12 }, (_, i) => row(`svc-${i}`));
		renderTooltip({ sections: [{ id: 's', rows }] });

		expect(screen.queryByTestId('chart-tooltip-search')).not.toBeInTheDocument();
	});

	it('renders the actions slot and the footer hint, and unpins from the footer', async () => {
		const onDismiss = jest.fn();
		renderTooltip(
			{ sections: [], footer: { hint: 'Click to drilldown' } },
			{
				isPinned: true,
				canPin: true,
				onDismiss,
				actions: <button type="button">Act</button>,
			},
		);

		expect(screen.getByTestId('chart-tooltip-actions')).toHaveTextContent('Act');
		expect(screen.getByTestId('chart-tooltip-footer')).toHaveTextContent(
			'Click to drilldown',
		);
		await userEvent.setup().click(screen.getByTestId('chart-tooltip-unpin'));
		expect(onDismiss).toHaveBeenCalledTimes(1);
	});

	it('takes the root test id the chart gives it', () => {
		renderTooltip({ sections: [] }, { testId: 'scatter-tooltip' });

		expect(screen.getByTestId('scatter-tooltip')).toBeInTheDocument();
	});
});
