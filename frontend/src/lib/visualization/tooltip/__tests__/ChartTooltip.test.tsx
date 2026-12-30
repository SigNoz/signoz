import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	within,
} from 'tests/test-utils';

import ChartTooltip, { type ChartTooltipProps } from '../ChartTooltip';
import type { TooltipModel, TooltipRow } from '../types';

const row = (
	id: string,
	overrides: Partial<TooltipRow<number>> = {},
): TooltipRow<number> => ({
	id,
	label: id,
	value: '1',
	color: '#f00',
	...overrides,
});

function renderTooltip(
	model: TooltipModel<number>,
	props: Partial<ChartTooltipProps<number>> = {},
): void {
	render(<ChartTooltip model={model} isPinned={false} {...props} />);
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

	it('marks a pinned tooltip on the root', () => {
		render(
			<ChartTooltip model={{ header: { title: 'now' }, sections: [] }} isPinned />,
		);
		expect(screen.getByTestId('uplot-tooltip-container')).toHaveAttribute(
			'data-pinned',
			'true',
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

		await userEvent
			.setup(NO_DELAY_USER_EVENT)
			.click(screen.getByTestId('chart-tooltip-row-button'));

		expect(onRowClick).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'a', data: 7 }),
			expect.anything(),
		);
	});

	it('offers a search once pinned with many rows, and says when nothing matches', async () => {
		const rows = Array.from({ length: 12 }, (_, i) => row(`svc-${i}`));
		renderTooltip({ sections: [{ id: 's', rows }] }, { isPinned: true });
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		const search = within(screen.getByTestId('chart-tooltip-search')).getByRole(
			'textbox',
		);
		await user.type(search, 'svc-1');
		expect(screen.getAllByTestId('chart-tooltip-row')).toHaveLength(3);

		await user.clear(search);
		await user.type(search, 'nothing');
		expect(screen.getByTestId('chart-tooltip-empty')).toBeInTheDocument();
	});

	it('takes the search placeholder from its host', async () => {
		const rows = Array.from({ length: 12 }, (_, i) => row(`svc-${i}`));
		renderTooltip(
			{ sections: [{ id: 's', rows }] },
			{ isPinned: true, searchPlaceholder: 'Search groups...' },
		);

		// The test ID lands on the design system's input frame; the input inside it
		// is markup the app doesn't own.
		const search = within(screen.getByTestId('chart-tooltip-search')).getByRole(
			'textbox',
		);
		expect(search).toHaveAttribute('placeholder', 'Search groups...');
		await userEvent.setup(NO_DELAY_USER_EVENT).type(search, 'nothing');

		expect(screen.getByTestId('chart-tooltip-empty')).toHaveTextContent(
			'No matches',
		);
	});

	it.each([
		[4, false],
		[5, true],
	])('pinned with %i rows, shows a search: %s', (count, shown) => {
		const rows = Array.from({ length: count }, (_, i) => row(`svc-${i}`));
		renderTooltip({ sections: [{ id: 'series', rows }] }, { isPinned: true });

		expect(screen.queryAllByTestId('chart-tooltip-search')).toHaveLength(
			shown ? 1 : 0,
		);
	});

	it('shows no search while hovering', () => {
		const rows = Array.from({ length: 12 }, (_, i) => row(`svc-${i}`));
		renderTooltip({ sections: [{ id: 's', rows }] });

		expect(screen.queryByTestId('chart-tooltip-search')).not.toBeInTheDocument();
	});

	it('docks the actions under a pinned tooltip and drops the footer', () => {
		renderTooltip(
			{ sections: [], footer: { hint: 'Click to drilldown' } },
			{
				isPinned: true,
				canPin: true,
				actions: <button type="button">Act</button>,
			},
		);

		expect(screen.getByTestId('chart-tooltip-actions')).toHaveTextContent('Act');
		expect(screen.queryByTestId('chart-tooltip-footer')).not.toBeInTheDocument();
	});

	it.each<[string, Partial<ChartTooltipProps<number>>]>([
		['no actions', {}],
		['actions that came out empty', { actions: false }],
		['rows that move the pin', { onRowClick: jest.fn() }],
	])('pinned with %s, tells how to unpin', (_, props) => {
		renderTooltip(
			{ sections: [], footer: { hint: 'Click for more actions' } },
			{ isPinned: true, canPin: true, ...props },
		);

		expect(screen.getByTestId('chart-tooltip-footer')).toHaveTextContent(
			/^Click outside to unpin$/,
		);
	});

	it('takes the root test id the chart gives it', () => {
		renderTooltip({ sections: [] }, { testId: 'scatter-tooltip' });

		expect(screen.getByTestId('scatter-tooltip')).toBeInTheDocument();
	});
});
