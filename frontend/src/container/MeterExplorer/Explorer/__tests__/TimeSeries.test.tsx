import { initialQueryMeterWithType, PANEL_TYPES } from 'constants/queryBuilder';
import { fromPerses } from 'pages/DashboardPage/DashboardContainer/queryV5/persesQueryAdapters';
import { render, screen } from 'tests/test-utils';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { COST_METER_DASHBOARD } from '../../Breakdown/dashboard';
import TimeSeries from '../TimeSeries';

const SELECT_METRIC = 'Select a metric and run a query to see the results';

jest.mock('../useTimeSeriesQueries', () => ({
	useTimeSeriesQueries: (): unknown => ({
		responseData: [],
		isLoading: true,
		isError: false,
	}),
}));

const renderWith = (currentQuery: Query): void => {
	render(<TimeSeries />, undefined, {
		queryBuilderOverrides: { currentQuery, stagedQuery: currentQuery },
	});
};

describe('Meter Explorer time series', () => {
	it('asks for a metric when the query has none', () => {
		renderWith(initialQueryMeterWithType);

		expect(screen.getByTestId('empty-description')).toHaveTextContent(
			SELECT_METRIC,
		);
	});

	it('does not ask for a metric when a dashboard query names it only in its aggregation', () => {
		renderWith(
			fromPerses(
				COST_METER_DASHBOARD.spec.panels['log-count'].spec.queries,
				PANEL_TYPES.BAR,
			),
		);

		expect(screen.queryByTestId('empty-description')).not.toBeInTheDocument();
	});
});
