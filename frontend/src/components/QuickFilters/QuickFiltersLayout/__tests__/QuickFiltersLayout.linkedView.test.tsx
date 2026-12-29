import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import ROUTES from 'constants/routes';
import {
	API,
	mockSavedViewsApi,
} from 'container/SavedViews/__tests__/savedViewsApiMock';
import {
	explorerUrl,
	makeView,
	queryWith,
	renderWithExplorerProviders,
} from 'container/SavedViews/__tests__/savedViewsTestUtils';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useShareBuilderUrl } from 'hooks/queryBuilder/useShareBuilderUrl';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { holdResponse } from 'tests/holdResponse';
import { act, render, screen, waitFor } from 'tests/test-utils';
import { DataSource } from 'types/common/queryBuilder';

import QuickFiltersLayout from '../QuickFiltersLayout';

const PATH = ROUTES.TRACES_EXPLORER;
const AWAITING = 'quick-filters-layout-awaiting-view';

const errors = makeView({ id: 'view-1', displayName: 'Errors' });
const cartQuery = queryWith(DataSource.TRACES, 'service.name = "cart"');
const defaultQuery = queryWith(DataSource.TRACES, '');

/** The filter on every render of the page content, so one stale frame shows. */
const renderedFilters: string[] = [];

function Content(): JSX.Element {
	useShareBuilderUrl({ defaultValue: defaultQuery });
	const { currentQuery } = useQueryBuilder();
	const { dataSource, filter } = currentQuery.builder.queryData[0];
	renderedFilters.push(`${dataSource}: ${filter?.expression ?? ''}`);
	return <div data-testid="content" />;
}

const layout = (
	<QuickFiltersLayout
		showFilters={false}
		savedViewProps={{ source: SavedviewtypesSourceDTO.traces }}
	>
		<Content />
	</QuickFiltersLayout>
);

describe('QuickFiltersLayout with a linked view', () => {
	beforeEach(() => {
		localStorage.clear();
		renderedFilters.length = 0;
	});

	it('holds the content back until it can show the query of the view', async () => {
		const { held, release } = holdResponse();
		mockSavedViewsApi([errors], { getHeld: held });
		renderWithExplorerProviders(
			layout,
			explorerUrl(PATH, { viewKey: errors.id }),
		);

		expect(screen.getByTestId(AWAITING)).toBeInTheDocument();
		expect(screen.queryByTestId('content')).not.toBeInTheDocument();
		release();

		await screen.findByTestId('content');
		expect(new Set(renderedFilters)).toStrictEqual(
			new Set(['traces: has_error = true']),
		);
	});

	it('shows the content when the view cannot be loaded', async () => {
		mockSavedViewsApi([]);
		// A faster 404 hides a request loop.
		server.use(
			rest.get(`${API}/:id`, (_, res, ctx) =>
				res(ctx.delay(50), ctx.status(404), ctx.json({ status: 'error' })),
			),
		);
		// Without the explorer harness, only the content can write the default query.
		render(layout, undefined, {
			initialRoute: explorerUrl(PATH, { viewKey: errors.id }),
		});

		await screen.findByTestId('content');
		// Content that asks for the view again on mount brings the loader back.
		await expect(
			screen.findByTestId(AWAITING, undefined, { timeout: 200 }),
		).rejects.toThrow(AWAITING);
		expect(screen.getByTestId('content')).toBeInTheDocument();
	});

	it('keeps the content while a view loads over a query already there', async () => {
		const { held, release } = holdResponse();
		mockSavedViewsApi([errors], { getHeld: held });
		const { history } = renderWithExplorerProviders(
			layout,
			explorerUrl(PATH, { query: cartQuery }),
		);
		await waitFor(() =>
			expect(renderedFilters.at(-1)).toBe('traces: service.name = "cart"'),
		);

		act(() => history.push(explorerUrl(PATH, { viewKey: errors.id })));

		expect(screen.getByTestId('content')).toBeInTheDocument();
		expect(screen.queryByTestId(AWAITING)).not.toBeInTheDocument();
		release();
	});
});
