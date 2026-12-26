import { initialQueryMeterWithType } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { firstDataView } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { mockSavedViewsApi } from 'container/SavedViews/__tests__/savedViewsApiMock';
import {
	explorerUrl,
	renderWithExplorerProviders,
} from 'container/SavedViews/__tests__/savedViewsTestUtils';
import { waitFor } from 'tests/test-utils';
import { DataSource } from 'types/common/queryBuilder';

import Explorer from '../Explorer';

jest.mock('components/QueryBuilderV2/QueryBuilderV2', () => ({
	QueryBuilderV2: (): null => null,
}));

jest.mock('container/TopNav/DateTimeSelectionV2', () => ({
	__esModule: true,
	default: (): null => null,
}));

jest.mock('../TimeSeries', () => ({
	__esModule: true,
	default: (): null => null,
}));

describe('Meter Explorer — assistant context', () => {
	it('adds the meter chart with the query that ran', async () => {
		mockSavedViewsApi([]);
		renderWithExplorerProviders(
			<Explorer />,
			explorerUrl(ROUTES.METER_EXPLORER, { query: initialQueryMeterWithType }),
			DataSource.METRICS,
		);

		await waitFor(() =>
			expect(firstDataView()).toMatchObject({
				key: 'metric_chart',
				shape: 'timeseries',
				signal: 'metrics',
				query: {
					requestType: 'time_series',
					compositeQuery: { queries: [{ spec: { source: 'meter' } }] },
				},
			}),
		);
	});
});
