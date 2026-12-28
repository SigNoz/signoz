import { toast } from '@signozhq/ui/toast';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { LOCALSTORAGE } from 'constants/localStorage';
import { QueryParams } from 'constants/query';
import { hasSerializedQuery } from 'lib/compositeQuery/serializer';
import ROUTES from 'constants/routes';
import { holdResponse } from 'tests/holdResponse';
import {
	fireEvent,
	screen,
	NO_DELAY_USER_EVENT,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';
import { DataSource } from 'types/common/queryBuilder';

import SavedViewsPanel from '../SavedViewsPanel';
import SavedViewsRestore from '../SavedViewsRestore';
import { mockSavedViewsApi } from './savedViewsApiMock';
import {
	expectUsable,
	explorerUrl,
	makeView,
	queryWith,
	renderWithExplorerProviders,
	urlParam,
	viewUrl,
	withGlobalTime,
} from './savedViewsTestUtils';

jest.mock('@signozhq/ui/toast', () => ({
	...jest.requireActual('@signozhq/ui/toast'),
	toast: { success: jest.fn(), danger: jest.fn() },
}));

const PATH = ROUTES.TRACES_EXPLORER;

const mine = makeView({ id: 'view-1', displayName: 'Errors' });
const alsoMine = makeView({ id: 'view-2', displayName: 'Slow spans' });
const theirs = makeView({
	id: 'view-3',
	displayName: 'Checkout errors',
	createdBy: 'someone@signoz.io',
});

function renderPanel(
	url = explorerUrl(PATH, {}),
): ReturnType<typeof renderWithExplorerProviders> {
	return renderWithExplorerProviders(
		<SavedViewsPanel
			source={SavedviewtypesSourceDTO.traces}
			onClose={jest.fn()}
		/>,
		url,
	);
}

const rowNames = (sectionTestId: string): string[] =>
	within(screen.getByTestId(sectionTestId))
		.getAllByTestId('saved-views-row-name')
		.map((row) => row.textContent ?? '');

const row = (name: string): HTMLElement =>
	screen
		.getAllByTestId('saved-views-row')
		.find((element) => element.textContent?.includes(name)) as HTMLElement;

const rowName = (name: string): HTMLElement =>
	within(row(name)).getByTestId('saved-views-row-name');

describe('SavedViewsPanel list', () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it('splits the views into created by me and created by others', async () => {
		mockSavedViewsApi([mine, alsoMine, theirs]);
		renderPanel();

		await screen.findByTestId('saved-views-list');
		expect(rowNames('saved-views-created-by-me')).toStrictEqual([
			'Errors',
			'Slow spans',
		]);
		expect(rowNames('saved-views-created-by-others')).toStrictEqual([
			'Checkout errors',
		]);
	});

	it('hides a section with no views', async () => {
		mockSavedViewsApi([mine]);
		renderPanel();

		await screen.findByTestId('saved-views-created-by-me');
		expect(screen.queryByTestId('saved-views-created-by-others')).toBeNull();
	});

	it('opens a view from its row, leaving its query to be hydrated', async () => {
		mockSavedViewsApi([mine, alsoMine]);
		const { history } = renderPanel(
			`${explorerUrl(PATH, {
				query: queryWith(DataSource.TRACES, 'has_error = false'),
			})}&keep=me`,
		);

		await screen.findByTestId('saved-views-list');
		await waitFor(() => expectUsable(rowName('Slow spans')));
		await userEvent.click(rowName('Slow spans'));

		await waitFor(() =>
			expect(urlParam(history, QueryParams.viewKey)).toBe(
				JSON.stringify(alsoMine.id),
			),
		);
		expect(hasSerializedQuery(new URLSearchParams(history.location.search))).toBe(
			false,
		);
		expect(urlParam(history, 'keep')).toBe('me');
	});

	it('hydrates a clicked view from its row, without waiting for a fetch', async () => {
		const { held, release } = holdResponse();
		mockSavedViewsApi([mine, alsoMine], { getHeld: held });
		const { history } = renderWithExplorerProviders(
			<>
				<SavedViewsRestore source={SavedviewtypesSourceDTO.traces} />
				<SavedViewsPanel
					source={SavedviewtypesSourceDTO.traces}
					onClose={jest.fn()}
				/>
			</>,
			explorerUrl(PATH, {}),
		);

		await screen.findByTestId('saved-views-list');
		await waitFor(() => expectUsable(rowName('Slow spans')));
		await userEvent.setup(NO_DELAY_USER_EVENT).click(rowName('Slow spans'));

		await waitFor(() =>
			expect(
				hasSerializedQuery(new URLSearchParams(history.location.search)) &&
					urlParam(history, QueryParams.viewKey),
			).toBe(JSON.stringify(alsoMine.id)),
		);
		release();
	});

	it('links each row to its view in the current time range', async () => {
		mockSavedViewsApi([mine, alsoMine]);
		renderWithExplorerProviders(
			withGlobalTime(
				<SavedViewsPanel
					source={SavedviewtypesSourceDTO.traces}
					onClose={jest.fn()}
				/>,
				{ selectedTime: '1h' },
			),
			explorerUrl(PATH, {}),
		);

		await screen.findByTestId('saved-views-list');
		const url = new URL(
			rowName('Slow spans').getAttribute('href') as string,
			window.location.origin,
		);

		expect(url.pathname).toBe(PATH);
		expect(url.searchParams.get(QueryParams.viewKey)).toBe(
			JSON.stringify(alsoMine.id),
		);
		expect(url.searchParams.has(QueryParams.panelTypes)).toBe(false);
		expect(hasSerializedQuery(url.searchParams)).toBe(false);
		expect(url.searchParams.get(QueryParams.relativeTime)).toBe('1h');
	});

	it.each([
		['Ctrl', { ctrlKey: true }],
		['Cmd', { metaKey: true }],
		['Shift', { shiftKey: true }],
	])('leaves a %s click on a row to the browser', async (_key, modifiers) => {
		mockSavedViewsApi([mine, alsoMine]);
		const { history } = renderPanel();
		await screen.findByTestId('saved-views-list');
		const before = history.location.search;

		let defaultPrevented: boolean | undefined;
		const recordClick = (event: MouseEvent): void => {
			defaultPrevented = event.defaultPrevented;
			// jsdom cannot open a new tab.
			event.preventDefault();
		};
		document.addEventListener('click', recordClick);
		fireEvent.click(rowName('Slow spans'), modifiers);
		document.removeEventListener('click', recordClick);

		expect(defaultPrevented).toBe(false);
		expect(history.location.search).toBe(before);
	});

	it('marks the open view and clears it from its row', async () => {
		mockSavedViewsApi([mine, alsoMine]);
		const { history } = renderPanel(viewUrl(PATH, mine));

		await screen.findByTestId('saved-views-list');
		const activeRow = row('Errors');
		expect(within(activeRow).getByTestId('saved-views-row-clear')).toBeVisible();
		expect(
			within(row('Slow spans')).queryByTestId('saved-views-row-clear'),
		).toBeNull();

		await userEvent.click(within(activeRow).getByTestId('saved-views-row-clear'));

		await waitFor(() =>
			expect(urlParam(history, QueryParams.viewKey)).toBeNull(),
		);
	});

	it('leaves the url alone when the open view is clicked again', async () => {
		mockSavedViewsApi([mine]);
		const { history } = renderPanel(viewUrl(PATH, mine));
		await screen.findByTestId('saved-views-list');
		const before = history.location.search;

		expect(rowName('Errors')).toHaveAttribute('aria-current', 'page');
		await userEvent.click(rowName('Errors'));

		expect(history.location.search).toBe(before);
	});

	describe('search', () => {
		it('filters both sections by name, ignoring case', async () => {
			mockSavedViewsApi([mine, alsoMine, theirs]);
			renderPanel();
			await screen.findByTestId('saved-views-list');

			await userEvent.type(
				screen.getByTestId('saved-views-search-field'),
				'ERRORS',
			);

			expect(rowNames('saved-views-created-by-me')).toStrictEqual(['Errors']);
			expect(rowNames('saved-views-created-by-others')).toStrictEqual([
				'Checkout errors',
			]);
		});

		it('says so when nothing matches, and recovers when cleared', async () => {
			mockSavedViewsApi([mine]);
			renderPanel();
			await screen.findByTestId('saved-views-list');
			const search = screen.getByTestId('saved-views-search-field');

			await userEvent.type(search, 'nothing like this');
			expect(
				screen.getByTestId('saved-views-list-no-results'),
			).toBeInTheDocument();
			expect(screen.queryByTestId('saved-views-list-create')).toBeNull();

			await userEvent.clear(search);
			expect(rowNames('saved-views-created-by-me')).toStrictEqual(['Errors']);
		});
	});

	it('lists only the views of its own source', async () => {
		mockSavedViewsApi([
			mine,
			makeView({
				id: 'view-9',
				displayName: 'Noisy logs',
				source: SavedviewtypesSourceDTO.logs,
			}),
		]);
		renderPanel();

		await screen.findByTestId('saved-views-list');
		expect(rowNames('saved-views-created-by-me')).toStrictEqual(['Errors']);
	});

	describe('last used view', () => {
		const lastUsedViews = (): unknown =>
			JSON.parse(localStorage.getItem(LOCALSTORAGE.LAST_USED_SAVED_VIEWS) ?? '{}');
		const logsEntry = { logs: { key: 'logs-view', value: 'Noisy logs' } };

		it('is remembered under the panel source, keeping the other sources', async () => {
			localStorage.setItem(
				LOCALSTORAGE.LAST_USED_SAVED_VIEWS,
				JSON.stringify(logsEntry),
			);
			mockSavedViewsApi([mine, alsoMine]);
			renderPanel();
			await screen.findByTestId('saved-views-list');
			await waitFor(() => expectUsable(rowName('Slow spans')));

			await userEvent.click(rowName('Slow spans'));

			await waitFor(() =>
				expect(lastUsedViews()).toStrictEqual({
					...logsEntry,
					traces: { key: alsoMine.id, value: 'Slow spans' },
				}),
			);
		});

		it('is filed under the source of the panel it was opened from', async () => {
			const logsView = makeView({
				id: 'view-9',
				displayName: 'Noisy logs',
				source: SavedviewtypesSourceDTO.logs,
				dataSource: DataSource.LOGS,
			});
			mockSavedViewsApi([logsView]);
			renderWithExplorerProviders(
				<SavedViewsPanel
					source={SavedviewtypesSourceDTO.logs}
					onClose={jest.fn()}
				/>,
				explorerUrl(ROUTES.LOGS_EXPLORER, {}),
				DataSource.LOGS,
			);
			await screen.findByTestId('saved-views-list');
			await waitFor(() => expectUsable(rowName('Noisy logs')));

			await userEvent.click(rowName('Noisy logs'));

			await waitFor(() =>
				expect(lastUsedViews()).toStrictEqual({
					logs: { key: logsView.id, value: 'Noisy logs' },
				}),
			);
		});
	});

	it('offers to create a view when there are none, and opens it', async () => {
		const requests = mockSavedViewsApi([], { createdId: 'view-new' });
		const { history } = renderPanel();

		const create = await screen.findByTestId('saved-views-list-create');
		await waitFor(() => expectUsable(create));
		await userEvent.click(create);
		await userEvent.type(
			screen.getByTestId('save-view-name-field'),
			'First view',
		);
		await userEvent.click(screen.getByTestId('save-view-submit'));

		await waitFor(() => expect(requests.created).toHaveLength(1));
		expect(toast.success).toHaveBeenCalledWith('View created', expect.anything());
		await waitFor(() =>
			expect(urlParam(history, QueryParams.viewKey)).toBe(
				JSON.stringify('view-new'),
			),
		);
		await expect(
			screen.findByTestId('saved-views-created-by-me'),
		).resolves.toHaveTextContent('First view');
	});

	it('shows the list error and loads the list on retry', async () => {
		mockSavedViewsApi([mine], { listFailures: 1 });
		renderPanel();

		await userEvent.click(await screen.findByTestId('saved-views-list-retry'));

		await expect(
			screen.findByTestId('saved-views-created-by-me'),
		).resolves.toHaveTextContent('Errors');
	});
});
