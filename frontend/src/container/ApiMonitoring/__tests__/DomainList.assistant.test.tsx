import ROUTES from 'constants/routes';
import { firstDataView } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { rest, server } from 'mocks-server/server';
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
	it('sends the same filter as the list request, OR included', async () => {
		const expressions: string[] = [];
		server.use(
			rest.post('*/third-party-apis/overview/list', async (req, res, ctx) => {
				const { filter } = await req.json<{ filter: { expression: string } }>();
				expressions.push(filter.expression);
				return res(ctx.status(200), ctx.json({ data: { data: { results: [] } } }));
			}),
		);
		const [queryData] = initialQueriesMap.traces.builder.queryData;
		const compositeQuery = encodeURIComponent(
			JSON.stringify({
				...initialQueriesMap.traces,
				builder: {
					...initialQueriesMap.traces.builder,
					queryData: [
						{
							...queryData,
							filter: { expression: "http_host = 'a.com' OR http_host = 'b.com'" },
						},
					],
				},
			}),
		);
		render(<DomainList />, undefined, {
			initialRoute: `${ROUTES.API_MONITORING}?compositeQuery=${compositeQuery}`,
		});

		await waitFor(() => expect(expressions).toHaveLength(1));
		expect(firstDataView()).toMatchObject({
			key: 'domain_list',
			filter: { expression: expressions[0] },
		});
	});
});
