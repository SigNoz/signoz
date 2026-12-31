import { useShareBuilderUrl } from 'hooks/queryBuilder/useShareBuilderUrl';
import { render, screen } from 'tests/test-utils';

import { QueryBar } from '../QueryBar';

jest.mock('hooks/queryBuilder/useShareBuilderUrl');

jest.mock('components/QueryBuilderV2', () => ({
	QueryBuilderV2: ({
		showOnlyWhereClause,
		panelType,
	}: {
		showOnlyWhereClause?: boolean;
		panelType: string;
	}): JSX.Element => (
		<div data-testid="query-builder">
			{`${panelType}:${String(showOnlyWhereClause)}`}
		</div>
	),
}));

describe('QueryBar', () => {
	it('shows only the where clause for a list query', () => {
		render(<QueryBar />);

		expect(screen.getByTestId('query-builder')).toHaveTextContent('list:true');
	});

	it('starts from a logs query on the audit source', () => {
		render(<QueryBar />);

		const { defaultValue } = jest.mocked(useShareBuilderUrl).mock.calls[0][0];
		const [queryData] = defaultValue.builder.queryData;
		expect(queryData.dataSource).toBe('logs');
		expect(queryData.source).toBe('audit');
	});
});
