import {
	NO_DELAY_USER_EVENT,
	act,
	fireEvent,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import TopList from '../components/TopList/TopList';
import { HEADER_HEIGHT, LIST_PADDING_Y, ROW_GAP } from '../constants';
import { mockListLayout } from './mockListLayout';
import type { TopListRow } from '../types';

function rowsOf(count: number): TopListRow[] {
	return Array.from({ length: count }, (_, index) => ({
		key: `A-${index}`,
		label: `service-${index}`,
		isEmptyLabel: false,
		value: count - index,
		rawValue: count - index,
		ratio: (count - index) / count,
		share: null,
		queryName: 'A',
		labels: { 'service.name': `service-${index}` },
		missingLabels: [],
	}));
}

const renderList = (
	count: number,
	{ clickable = false } = {},
): ReturnType<typeof render> =>
	render(
		<TopList
			rows={rowsOf(count)}
			valueName="count()"
			thresholds={[]}
			tooltipActions={clickable ? jest.fn() : undefined}
		/>,
	);

const renderedRows = (): HTMLElement[] =>
	screen.queryAllByTestId('top-list-row');

mockListLayout();

const focusedRowIndex = (): string | null =>
	document.activeElement?.getAttribute('data-row-index') ?? null;

// Moving focus can scroll the window first, and the target row mounts a frame later.
let user: ReturnType<typeof userEvent.setup>;
beforeEach(() => {
	user = userEvent.setup(NO_DELAY_USER_EVENT);
});

async function pressKey(key: string): Promise<void> {
	await user.keyboard(`{${key}}`);
	await act(async () => {
		await new Promise((resolve) => setTimeout(resolve, 100));
	});
}

const hover = (element: Element): Promise<void> => user.hover(element);

describe('TopList', () => {
	it('renders every row of a list that fits', () => {
		renderList(5);

		expect(renderedRows()).toHaveLength(5);
	});

	it.each([100, 1000])('renders only a window of a %i-row list', (count) => {
		renderList(count);

		const rendered = renderedRows().length;
		expect(rendered).toBeGreaterThan(0);
		expect(rendered).toBeLessThan(40);
	});

	it('jumps to the first and last rows with Home and End', async () => {
		renderList(20, { clickable: true });
		renderedRows()[5].focus();

		await pressKey('End');
		expect(focusedRowIndex()).toBe('19');

		await pressKey('Home');
		expect(focusedRowIndex()).toBe('0');
	});

	it('stays put at the ends of the list', async () => {
		renderList(3, { clickable: true });
		const rows = renderedRows();
		rows[0].focus();

		await pressKey('ArrowUp');
		expect(rows[0]).toHaveFocus();
	});

	it('numbers rows and shows their share when asked', () => {
		const rows = rowsOf(2).map((row, index) => ({
			...row,
			share: index === 0 ? 2 / 3 : 1 / 3,
		}));
		render(
			<TopList
				rows={rows}
				valueName="count()"
				thresholds={[]}
				showRank
				showShare
			/>,
		);

		expect(
			screen.getAllByTestId('top-list-row-rank').map((rank) => rank.textContent),
		).toStrictEqual(['1', '2']);
		expect(
			screen
				.getAllByTestId('top-list-row-share')
				.map((share) => share.textContent),
		).toStrictEqual(['67%', '33%']);
	});

	it('paints bars the panel color unless a background threshold matches', () => {
		render(
			<TopList
				rows={rowsOf(2)}
				valueName="count()"
				barColor="#00C853"
				thresholds={[
					{ value: 2, operator: '>=', color: 'Red', format: 'background' },
				]}
			/>,
		);

		const fills = screen.getAllByTestId('top-list-row-fill');
		expect(fills[0].style.getPropertyValue('--fill-color')).not.toBe('#00C853');
		expect(fills[1].style.getPropertyValue('--fill-color')).toBe('#00C853');
	});

	it('heads the columns that are shown', () => {
		render(
			<TopList
				rows={rowsOf(2)}
				valueName="count()"
				labelName="service.name"
				thresholds={[]}
				showRank
				showShare
			/>,
		);

		expect(screen.getByTestId('top-list-header').textContent).toBe(
			'#service.nameSharecount()',
		);
	});

	it('explains a header on hover with its full name', async () => {
		render(
			<TopList
				rows={rowsOf(2)}
				valueName="sum(signoz_calls_total)"
				labelName="service.name"
				thresholds={[]}
			/>,
		);

		await hover(screen.getByTestId('top-list-header-value'));

		const tooltip = await screen.findAllByTestId(
			'top-list-header-tooltip',
			{},
			{ timeout: 2000 },
		);
		expect(tooltip[0]).toHaveTextContent(
			'sum(signoz_calls_total)The value each row is ranked by.',
		);
	});

	it('follows the pointer with the hovered row in the tooltip', async () => {
		const rows = rowsOf(2).map((row) => ({ ...row, share: 0.5 }));
		render(<TopList rows={rows} valueName="count()" thresholds={[]} showShare />);

		await hover(renderedRows()[1]);

		await expect(
			screen.findByTestId('chart-tooltip-title'),
		).resolves.toHaveTextContent('service-1');
		expect(
			screen.getAllByTestId('chart-tooltip-row').map((row) => row.textContent),
		).toStrictEqual(['count()1', 'Share of listed total50%']);
	});

	it('hides the tooltip over the empty space below the rows', async () => {
		renderList(2);
		await hover(renderedRows()[1]);
		await screen.findByTestId('top-list-tooltip');

		await hover(screen.getByTestId('top-list'));

		expect(screen.queryByTestId('top-list-tooltip')).not.toBeInTheDocument();
	});

	it('hides the tooltip when the pointer leaves the list', async () => {
		renderList(2);
		await hover(renderedRows()[0]);
		await screen.findByTestId('top-list-tooltip');

		await user.unhover(screen.getByTestId('top-list-scroller'));

		expect(screen.queryByTestId('top-list-tooltip')).not.toBeInTheDocument();
	});

	it('hints at drilldown, not pinning, when rows are clickable', async () => {
		render(
			<TopList
				rows={rowsOf(2)}
				valueName="count()"
				thresholds={[]}
				tooltipActions={jest.fn()}
			/>,
		);
		await hover(renderedRows()[0]);

		const footer = await screen.findByTestId('chart-tooltip-footer');
		expect(footer).toHaveTextContent('Click for more actions');
		expect(footer).not.toHaveTextContent('to pin the tooltip');
	});

	it('pins on a click, docks the row actions, and lets go on the next press', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const rows = rowsOf(3);
		const tooltipActions = jest.fn((row: { label: string }): JSX.Element => (
			<span data-testid="docked">{row.label}</span>
		));
		render(
			<TopList
				rows={rows}
				valueName="count()"
				thresholds={[]}
				tooltipActions={tooltipActions}
			/>,
		);
		const [first, second] = renderedRows();

		await user.click(first);
		await expect(screen.findByTestId('docked')).resolves.toHaveTextContent(
			rows[0].label,
		);
		expect(screen.queryByTestId('chart-tooltip-footer')).not.toBeInTheDocument();

		// Pinned, the list goes inert, so the next press lands outside and lets go.
		expect(screen.getByTestId('top-list')).toHaveAttribute('data-pinned', 'true');
		await hover(second);
		expect(screen.getByTestId('docked')).toHaveTextContent(rows[0].label);

		await user.keyboard('{Escape}');
		expect(screen.queryByTestId('top-list-tooltip')).not.toBeInTheDocument();
		expect(screen.getByTestId('top-list')).toHaveAttribute(
			'data-pinned',
			'false',
		);
	});

	it('lets go when a refresh drops the pinned row, so hover works again', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const rows = rowsOf(3);
		const tooltipActions = jest.fn((): JSX.Element => (
			<span data-testid="docked" />
		));
		const ui = (shown: TopListRow[]): JSX.Element => (
			<TopList
				rows={shown}
				valueName="count()"
				thresholds={[]}
				tooltipActions={tooltipActions}
			/>
		);
		const { rerender } = render(ui(rows));
		await user.click(renderedRows()[0]);
		await screen.findByTestId('docked');

		rerender(ui(rows.slice(1)));

		expect(screen.getByTestId('top-list')).toHaveAttribute(
			'data-pinned',
			'false',
		);
		await hover(renderedRows()[0]);
		await expect(
			screen.findByTestId('top-list-tooltip'),
		).resolves.toBeInTheDocument();
	});

	it('lets go when the page scrolls, but not when the tooltip does', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<div data-testid="dashboard-scroller">
				<TopList
					rows={rowsOf(3)}
					valueName="count()"
					thresholds={[]}
					tooltipActions={(): JSX.Element => <span data-testid="docked" />}
				/>
			</div>,
		);
		await user.click(renderedRows()[0]);

		fireEvent.scroll(await screen.findByTestId('docked'));
		expect(screen.getByTestId('top-list')).toHaveAttribute('data-pinned', 'true');

		fireEvent.scroll(screen.getByTestId('dashboard-scroller'));
		expect(screen.getByTestId('top-list')).toHaveAttribute(
			'data-pinned',
			'false',
		);
	});

	it('moves focus into the actions on a keyboard pin, and back on Escape', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<TopList
				rows={rowsOf(3)}
				valueName="count()"
				thresholds={[]}
				tooltipActions={(): JSX.Element => (
					<button type="button" data-testid="docked-action">
						View in Logs
					</button>
				)}
			/>,
		);
		const [first] = renderedRows();
		act(() => first.focus());

		await user.keyboard('{Enter}');
		await waitFor(() =>
			expect(screen.getByTestId('docked-action')).toHaveFocus(),
		);

		await user.keyboard('{Escape}');
		expect(first).toHaveFocus();
	});

	it('leaves the footer out when rows are not clickable', async () => {
		renderList(2);
		await hover(renderedRows()[0]);
		await screen.findByTestId('top-list-tooltip');

		expect(screen.queryByTestId('chart-tooltip-footer')).not.toBeInTheDocument();
	});

	it('shows neither rank nor share by default', () => {
		renderList(3);

		expect(screen.queryByTestId('top-list-row-rank')).not.toBeInTheDocument();
		expect(screen.queryByTestId('top-list-row-share')).not.toBeInTheDocument();
	});

	it('cuts the middle out of a label wider than its bar', () => {
		// 100px bar, 17px of label inset, 10px per character: 8 characters fit.
		jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(100);
		jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
			font: '',
			measureText: (text: string) => ({ width: text.length * 10 }),
		} as unknown as CanvasRenderingContext2D);

		renderList(1, { clickable: true });

		expect(screen.getByTestId('top-list-row-label')).toHaveTextContent(
			'serv…e-0',
		);
		expect(renderedRows()[0]).toHaveAttribute('aria-label', 'service-0: 1');
	});

	it('focuses a row that was out of view once it renders', async () => {
		renderList(1000, { clickable: true });
		renderedRows()[0].focus();

		await pressKey('End');

		expect(focusedRowIndex()).toBe('999');
	});

	it('scrolls a row moved to below the view fully into it', async () => {
		renderList(100, { clickable: true });
		const container = screen.getByTestId('top-list-scroller');
		const rowHeight = parseInt(
			screen.getByTestId('top-list').style.getPropertyValue('--row-height'),
			10,
		);
		const rowsTop = LIST_PADDING_Y / 2 + HEADER_HEIGHT + ROW_GAP;
		const rowBottom = (index: number): number =>
			rowsTop + index * (rowHeight + ROW_GAP) + rowHeight;
		const firstHidden = Array.from({ length: 100 }, (_, index) => index).find(
			(index) => rowBottom(index) > container.clientHeight,
		) as number;
		renderedRows()
			.find(
				(row) => row.getAttribute('data-row-index') === String(firstHidden - 1),
			)
			?.focus();

		await pressKey('ArrowDown');

		expect(focusedRowIndex()).toBe(String(firstHidden));
		expect(container.scrollTop + container.clientHeight).toBeGreaterThanOrEqual(
			rowBottom(firstHidden),
		);
	});

	it('makes one row the Tab stop and moves it with focus', async () => {
		renderList(5, { clickable: true });
		const tabStops = (): string[] =>
			renderedRows()
				.filter((row) => row.tabIndex === 0)
				.map((row) => row.getAttribute('data-row-index') as string);

		expect(tabStops()).toStrictEqual(['0']);

		renderedRows()[0].focus();
		await pressKey('ArrowDown');

		expect(tabStops()).toStrictEqual(['1']);
	});

	it('moves through rows that are not clickable by keyboard', async () => {
		renderList(20);
		renderedRows()[0].focus();

		await pressKey('End');

		expect(focusedRowIndex()).toBe('19');
	});

	it('positions each row in the whole list', () => {
		renderList(100);

		const [first] = screen.getAllByTestId('top-list-item');
		expect(first).toHaveAttribute('aria-posinset', '1');
		expect(first).toHaveAttribute('aria-setsize', '100');
	});

	it('renders rows that are not clickable as plain list items', () => {
		renderList(3);

		expect(renderedRows().map((row) => row.tagName)).toStrictEqual([
			'DIV',
			'DIV',
			'DIV',
		]);
		expect(screen.getAllByTestId('top-list-item')[0]).toHaveAttribute(
			'aria-label',
			'service-0: 3',
		);
	});

	it('keeps the tooltip on the hovered row when a refetch reorders the rows', async () => {
		const rows = rowsOf(3);
		const { rerender } = render(
			<TopList rows={rows} valueName="count()" thresholds={[]} />,
		);
		await hover(renderedRows()[1]);
		await expect(
			screen.findByTestId('chart-tooltip-title'),
		).resolves.toHaveTextContent('service-1');

		rerender(
			<TopList
				rows={[rows[1], rows[0], rows[2]]}
				valueName="count()"
				thresholds={[]}
			/>,
		);

		expect(screen.getByTestId('chart-tooltip-title')).toHaveTextContent(
			'service-1',
		);
	});
});
