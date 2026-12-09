import { render, screen } from 'tests/test-utils';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { EQueryType } from 'types/common/dashboard';

import ClickHouseQueryContainer from '../index';

jest.mock('hooks/queryBuilder/useQueryBuilder', () => ({
	useQueryBuilder: jest.fn(),
}));

jest.mock('container/QueryBuilder/rawQueryEditors/ClickHouse/query', () => ({
	__esModule: true,
	default: (): null => null,
}));

const mockUseQueryBuilder = useQueryBuilder as unknown as jest.Mock;

describe('ClickHouseQueryContainer', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockUseQueryBuilder.mockReturnValue({
			currentQuery: {
				queryType: EQueryType.CLICKHOUSE,
				clickhouse_sql: [{ name: 'A', query: '', legend: '', disabled: false }],
			},
			addNewQueryItem: jest.fn(),
		});
	});

	it('shows table interactivity notice when drilldown is supported on table panels', () => {
		render(
			<ClickHouseQueryContainer panelType={PANEL_TYPES.TABLE} supportsDrilldown />,
		);

		const notice = screen.getByTestId('clickhouse-drilldown-notice');
		expect(notice).toHaveTextContent(
			'Breakout by, View in Logs/Traces, and Filter are unavailable in ClickHouse Query mode. Switch to Query Builder to use table interactivity.',
		);
	});

	it('shows panel drilldown notice when drilldown is supported on non-table panels', () => {
		render(
			<ClickHouseQueryContainer
				panelType={PANEL_TYPES.TIME_SERIES}
				supportsDrilldown
			/>,
		);

		const notice = screen.getByTestId('clickhouse-drilldown-notice');
		expect(notice).toHaveTextContent(
			'Breakout by and View in Logs/Traces are unavailable in ClickHouse Query mode. Switch to Query Builder to use panel drilldown.',
		);
	});

	it('does not show drilldown notice when drilldown is not supported', () => {
		render(
			<ClickHouseQueryContainer
				panelType={PANEL_TYPES.LIST}
				supportsDrilldown={false}
			/>,
		);

		expect(
			screen.queryByTestId('clickhouse-drilldown-notice'),
		).not.toBeInTheDocument();
	});
});
