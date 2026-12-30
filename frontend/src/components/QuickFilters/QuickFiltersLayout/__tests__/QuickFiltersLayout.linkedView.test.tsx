import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { LOCALSTORAGE } from 'constants/localStorage';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { mockSavedViewsApi } from 'container/SavedViews/__tests__/savedViewsApiMock';
import {
	explorerUrl,
	makeView,
	queryWith,
	renderWithExplorerProviders,
	urlParam,
} from 'container/SavedViews/__tests__/savedViewsTestUtils';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useShareBuilderUrl } from 'hooks/queryBuilder/useShareBuilderUrl';
import { hasSerializedQuery } from 'lib/compositeQuery/serializer';
import { holdResponse } from 'tests/holdResponse';
import { NO_DELAY_USER_EVENT, screen, userEvent } from 'tests/test-utils';
import { DataSource } from 'types/common/queryBuilder';
import { readUrl } from 'lib/urlParams/url';

import QuickFiltersLayout from '../QuickFiltersLayout';

const PATH = ROUTES.TRACES_EXPLORER;
const AWAITING = 'quick-filters-layout-awaiting-view';

const errors = makeView({ id: 'view-1', displayName: 'Errors' });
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

	it('shows an error and writes no query when the view cannot be loaded', async () => {
		mockSavedViewsApi([]);
		const { history } = renderWithExplorerProviders(
			layout,
			explorerUrl(PATH, { viewKey: errors.id }),
		);

		await screen.findByTestId('saved-view-load-error');
		expect(screen.queryByTestId('content')).not.toBeInTheDocument();
		expect(hasSerializedQuery(readUrl(history.location))).toBe(false);
	});

	it('loads the view on retry', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockSavedViewsApi([]);
		renderWithExplorerProviders(
			layout,
			explorerUrl(PATH, { viewKey: errors.id }),
		);
		await screen.findByTestId('saved-view-load-error');

		mockSavedViewsApi([errors]);
		await user.click(screen.getByTestId('saved-view-load-retry'));

		await screen.findByTestId('content');
		expect(renderedFilters.at(-1)).toBe('traces: has_error = true');
	});

	it('clears a failed view and keeps the last used one', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const lastUsed = JSON.stringify({ traces: { key: 'view-2', value: 'Mine' } });
		localStorage.setItem(LOCALSTORAGE.LAST_USED_SAVED_VIEWS, lastUsed);
		mockSavedViewsApi([]);
		const { history } = renderWithExplorerProviders(
			layout,
			explorerUrl(PATH, { viewKey: errors.id }),
		);
		await screen.findByTestId('saved-view-load-error');

		await user.click(screen.getByTestId('saved-view-load-clear'));

		await screen.findByTestId('content');
		expect(urlParam(history, QueryParams.viewKey)).toBeNull();
		expect(localStorage.getItem(LOCALSTORAGE.LAST_USED_SAVED_VIEWS)).toBe(
			lastUsed,
		);
	});
});
