import ROUTES from 'constants/routes';
import { firstDataView } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { render, waitFor } from 'tests/test-utils';

import { initialQueriesMap } from 'constants/queryBuilder';

import DomainList from '../Explorer/Domains/DomainList';

jest.mock('components/QueryBuilderV2/QueryV2/QuerySearch/QuerySearch', () => ({
	__esModule: true,
	default: (): null => null,
}));

jest.mock('container/Toolbar/Toolbar', () => ({
	__esModule: true,
	default: (): null => null,
}));

// Under the test router it keeps rewriting the URL, which re-renders the page
// without end.
jest.mock('hooks/queryBuilder/useShareBuilderUrl', () => ({
	useShareBuilderUrl: jest.fn(),
}));

describe('DomainList — assistant context', () => {
	it('adds the domain list with the filter from the url', async () => {
		const [queryData] = initialQueriesMap.traces.builder.queryData;
		const compositeQuery = encodeURIComponent(
			JSON.stringify({
				...initialQueriesMap.traces,
				builder: {
					...initialQueriesMap.traces.builder,
					queryData: [
						{ ...queryData, filter: { expression: "service.name = 'checkout'" } },
					],
				},
			}),
		);
		render(<DomainList />, undefined, {
			initialRoute: `${ROUTES.API_MONITORING}?compositeQuery=${compositeQuery}`,
		});

		await waitFor(() =>
			expect(firstDataView()).toMatchObject({
				key: 'domain_list',
				filter: {
					expression: "kind_string = 'Client' AND (service.name = 'checkout')",
				},
			}),
		);
	});
});
