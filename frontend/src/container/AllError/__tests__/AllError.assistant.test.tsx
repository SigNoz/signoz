import { firstDataView } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { render, waitFor } from 'tests/test-utils';

import AllErrors from '../index';
import { INIT_URL_WITH_COMMON_QUERY } from '../tests/constants';
import { urlKey } from '../utils';

describe('AllErrors — assistant context', () => {
	it('adds the exception list with the filter, column search, sort and page from the url', async () => {
		const params = new URLSearchParams({
			[urlKey.exceptionType]: 'Timeout',
			[urlKey.orderParam]: 'exceptionCount',
			[urlKey.order]: 'descending',
			[urlKey.offset]: '10',
			[urlKey.pageSize]: '10',
		});
		render(<AllErrors />, undefined, {
			initialRoute: `${INIT_URL_WITH_COMMON_QUERY}&${params}`,
		});

		await waitFor(() =>
			expect(firstDataView()).toMatchObject({
				key: 'exception_list',
				filter: { expression: "deployment.environment in ['mq-kafka']" },
				sort: [{ field: { name: 'exceptionCount' }, direction: 'desc' }],
				pagination: { page: 2, pageSize: 10 },
				settings: [{ name: 'exception_type_contains', value: 'Timeout' }],
			}),
		);
	});
});
