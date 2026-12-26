import type { DragEndEvent } from '@dnd-kit/core';
import get from 'api/browser/localstorage/get';
import set from 'api/browser/localstorage/set';
import { useColumnStore } from 'components/TanStackTableView/useColumnStore';
import { LOCALSTORAGE } from 'constants/localStorage';
import CeleryOverview from 'pages/Celery/CeleryOverview/CeleryOverview';
import {
	act,
	render,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';

let mockDragEnd: (event: DragEndEvent) => void = jest.fn();

jest.mock('@dnd-kit/core', () => ({
	...jest.requireActual('@dnd-kit/core'),
	DndContext: ({
		children,
		onDragEnd,
	}: {
		children: React.ReactNode;
		onDragEnd: (event: DragEndEvent) => void;
	}): React.ReactNode => {
		mockDragEnd = onDragEnd;
		return children;
	},
}));

const mockRows = Array.from({ length: 25 }, (_, i) => ({
	key: `row-${i}`,
	service_name: `service-${String(i).padStart(2, '0')}`,
	span_name: i === 3 ? 'publish orders' : 'process',
	messaging_system: 'kafka',
	destination: 'topic',
	kind_string: 'Producer',
	error_percentage: i,
	p95_latency: 10,
	throughput: 1,
}));

jest.mock(
	'components/CeleryOverview/CeleryOverviewTable/useQueueOverview',
	() => ({
		useQueueOverview: (): unknown => ({ data: mockRows, isFetching: false }),
	}),
);
jest.mock('container/TopNav/DateTimeSelectionV2', () => (): null => null);
jest.mock(
	'components/CeleryOverview/CeleryOverviewConfigOptions/CeleryOverviewConfigOptions',
	() => (): null => null,
);
jest.mock(
	'pages/Celery/CeleryOverview/CeleryOverviewDetail/CeleryOverviewDetails',
	() =>
		({ details }: { details: { service_name: string } }): JSX.Element => (
			<div data-testid="mq-overview-details-drawer">{details.service_name}</div>
		),
);

const STORE_KEY = '@signoz/table-columns/celery-overview';

const renderPage = (): ReturnType<typeof render> => render(<CeleryOverview />);

const headerIds = (): string[] =>
	screen
		.getAllByTestId(/^tanstack-header-(?!.*-sort$)/)
		.map((th) => th.dataset.testid?.replace('tanstack-header-', '') ?? '');

// The first row is the header's.
const bodyRows = (): HTMLElement[] => screen.getAllByRole('row').slice(1);

const drag = (from: string, to: string): void =>
	act(() =>
		mockDragEnd({
			active: { id: from },
			over: { id: to },
		} as unknown as DragEndEvent),
	);

describe('CeleryOverviewTable', () => {
	beforeEach(() => {
		window.localStorage.clear();
		useColumnStore.setState({ tables: {} });
	});

	it('lists the highest error rates first, 20 to a page', () => {
		renderPage();

		expect(bodyRows()).toHaveLength(20);
		expect(bodyRows()[0]).toHaveTextContent('service-24');
		expect(screen.getByTestId('pagination-total-count')).toHaveTextContent(
			'1 - 20 of 25',
		);
	});

	it('cycles the sort from the header', async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		renderPage();

		await user.click(screen.getByTestId('tanstack-header-service_name-sort'));
		expect(bodyRows()[0]).toHaveTextContent('service-00');
		await user.click(screen.getByTestId('tanstack-header-service_name-sort'));
		expect(bodyRows()[0]).toHaveTextContent('service-24');
		await user.click(screen.getByTestId('tanstack-header-service_name-sort'));
		expect(bodyRows()[0]).toHaveTextContent('service-00');
	});

	it('searches across all columns and reports no data', async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		renderPage();
		const search = within(screen.getByTestId('mq-overview-search')).getByRole(
			'textbox',
		);

		await user.type(search, 'publish');
		expect(bodyRows()).toHaveLength(1);
		expect(bodyRows()[0]).toHaveTextContent('service-03');

		await user.type(search, 'nothing');
		expect(screen.getByText('No data')).toBeInTheDocument();
		expect(screen.queryByText('service-03')).not.toBeInTheDocument();
	});

	it('filters by one column from its header', async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		renderPage();

		await user.click(screen.getByTestId('mq-overview-filter-span_name'));
		await user.type(
			within(
				await screen.findByTestId('mq-overview-filter-span_name-input'),
			).getByRole('textbox'),
			'publish{Enter}',
		);

		await waitFor(() => expect(bodyRows()).toHaveLength(1));
		expect(
			within(screen.getByTestId('mq-overview-search')).getByRole('textbox'),
		).toHaveValue('publish');
	});

	it('opens the drawer for the clicked row', async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		renderPage();

		await user.click(within(bodyRows()[0]).getAllByRole('cell')[1]);

		expect(screen.getByTestId('mq-overview-details-drawer')).toHaveTextContent(
			'service-24',
		);
	});

	it('reorders columns on a header drag and keeps the order', () => {
		const { unmount } = renderPage();

		drag('throughput', 'span_name');
		expect(headerIds()[1]).toBe('throughput');

		unmount();
		useColumnStore.setState({ tables: {} });
		renderPage();

		expect(headerIds()[1]).toBe('throughput');
	});

	it('moves the order saved by the previous table into the column store', () => {
		set(
			LOCALSTORAGE.CELERY_OVERVIEW_COLUMNS,
			JSON.stringify([
				{ key: 'destination', title: 'DESTINATION' },
				{ key: 'service_name', title: 'SERVICE NAME' },
			]),
		);

		renderPage();

		expect(headerIds().slice(0, 3)).toStrictEqual([
			'destination',
			'service_name',
			'span_name',
		]);
		expect(get(LOCALSTORAGE.CELERY_OVERVIEW_COLUMNS)).toBeNull();
		expect(get(STORE_KEY)).toContain('destination');
	});
});
