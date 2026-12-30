import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { LOCALSTORAGE } from 'constants/localStorage';
import { QueryParams } from 'constants/query';
import { PANEL_TYPES } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { buildSavedViewReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/saved-view.permissions';
import { setupAuthzDeny } from 'lib/authz/utils/authz-test-utils';
import { deserialize } from 'lib/compositeQuery/serializer';
import { server } from 'mocks-server/server';
import { holdResponse } from 'tests/holdResponse';
import { act, waitFor } from 'tests/test-utils';
import { DataSource } from 'types/common/queryBuilder';
import { readUrl } from 'lib/urlParams/url';

import { mockSavedViewsApi } from '../../__tests__/savedViewsApiMock';
import {
	explorerUrl,
	ExplorerUrl,
	makeView,
	queryWith,
	renderWithExplorerProviders,
	urlParam,
} from '../../__tests__/savedViewsTestUtils';
import SavedViewsRestore from '../../SavedViewsRestore';

const PATH = ROUTES.TRACES_EXPLORER;

const errors = makeView({
	id: 'view-1',
	displayName: 'Errors',
	panelType: PANEL_TYPES.TIME_SERIES,
});

const cartQuery = queryWith(DataSource.TRACES, 'service.name = "cart"');

function renderRestore(url: string): ExplorerUrl {
	return renderWithExplorerProviders(
		<SavedViewsRestore source={SavedviewtypesSourceDTO.traces} />,
		url,
	).history;
}

function urlExpression(history: ExplorerUrl): string | undefined {
	const query = deserialize(readUrl(history.location));
	return query?.builder?.queryData[0].filter?.expression;
}

const settle = (): Promise<void> =>
	act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));

describe('useHydrateUrlFromViewKey', () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it('fills in the query and panel type of a link with only a view key', async () => {
		mockSavedViewsApi([errors]);
		const history = renderRestore(
			explorerUrl(PATH, { viewKey: errors.id, relativeTime: '1h' }),
		);

		await waitFor(() => expect(urlExpression(history)).toBe('has_error = true'));
		expect(urlParam(history, QueryParams.panelTypes)).toBe(
			JSON.stringify(PANEL_TYPES.TIME_SERIES),
		);
		expect(urlParam(history, QueryParams.viewKey)).toBe(
			JSON.stringify(errors.id),
		);
		expect(urlParam(history, QueryParams.relativeTime)).toBe('1h');
	});

	it('keeps the last used view when a link opens another', async () => {
		const lastUsed = JSON.stringify({ traces: { key: 'view-2', value: 'Mine' } });
		localStorage.setItem(LOCALSTORAGE.LAST_USED_SAVED_VIEWS, lastUsed);
		mockSavedViewsApi([errors]);
		const history = renderRestore(explorerUrl(PATH, { viewKey: errors.id }));

		await waitFor(() => expect(urlExpression(history)).toBe('has_error = true'));
		expect(localStorage.getItem(LOCALSTORAGE.LAST_USED_SAVED_VIEWS)).toBe(
			lastUsed,
		);
	});

	it('loads a view the url moves to after mounting', async () => {
		mockSavedViewsApi([errors]);
		const history = renderRestore(explorerUrl(PATH, { query: cartQuery }));

		act(() => history.push(explorerUrl(PATH, { viewKey: errors.id })));

		await waitFor(() => expect(urlExpression(history)).toBe('has_error = true'));
	});

	// A default query next to the viewKey could be saved over the view.
	it('writes no query when the view fails to load', async () => {
		mockSavedViewsApi([]);
		const history = renderRestore(explorerUrl(PATH, { viewKey: errors.id }));

		await settle();
		expect(urlExpression(history)).toBeUndefined();
		expect(urlParam(history, QueryParams.viewKey)).toBe(
			JSON.stringify(errors.id),
		);
	});

	it('writes the default query for a view the user may not read', async () => {
		mockSavedViewsApi([errors]);
		server.use(setupAuthzDeny(buildSavedViewReadPermission(errors.id)));
		const history = renderRestore(explorerUrl(PATH, { viewKey: errors.id }));

		await waitFor(() => expect(urlExpression(history)).toBe(''));
	});

	it('leaves a link that carries its own query alone', async () => {
		mockSavedViewsApi([errors]);
		const history = renderRestore(
			explorerUrl(PATH, { query: cartQuery, viewKey: errors.id }),
		);

		await settle();
		expect(urlExpression(history)).toBe('service.name = "cart"');
	});

	it('does not bring back a view left while it was loading', async () => {
		const { held, release } = holdResponse();
		mockSavedViewsApi([errors], { getHeld: held });
		const history = renderRestore(explorerUrl(PATH, { viewKey: errors.id }));

		act(() => history.push(explorerUrl(PATH, { query: cartQuery })));
		release();
		await settle();

		expect(urlParam(history, QueryParams.viewKey)).toBeNull();
		expect(urlExpression(history)).toBe('service.name = "cart"');
	});
});
