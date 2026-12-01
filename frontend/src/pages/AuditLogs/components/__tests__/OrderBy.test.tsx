import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { initialQueriesMap } from 'constants/queryBuilder';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import { OrderBy } from '../OrderBy';

jest.mock('hooks/queryBuilder/useQueryBuilder');

jest.mock('components/OrderBy/ListViewOrderBy', () => ({
	__esModule: true,
	default: ({
		value,
		onChange,
		fieldKeysConfig,
	}: {
		value: string;
		onChange: (value: string) => void;
		fieldKeysConfig?: { source?: string };
	}): JSX.Element => (
		<div>
			<span data-testid="order-by-value">{value}</span>
			<span data-testid="order-by-source">{fieldKeysConfig?.source}</span>
			<button
				type="button"
				data-testid="order-by-pick"
				aria-label="Pick ascending"
				onClick={(): void => onChange('timestamp:asc')}
			/>
		</div>
	),
}));

type QueryBuilder = ReturnType<typeof useQueryBuilder>;

const redirectWithQueryBuilderData = jest.fn() as jest.MockedFunction<
	QueryBuilder['redirectWithQueryBuilderData']
>;

function mockQueryBuilder(query: Query): void {
	const builder: Partial<QueryBuilder> = {
		stagedQuery: query,
		currentQuery: query,
		redirectWithQueryBuilderData,
	};
	jest.mocked(useQueryBuilder).mockReturnValue(builder as QueryBuilder);
}

function withOrder(columnName: string, order: string): Query {
	return {
		...initialQueriesMap.logs,
		builder: {
			...initialQueriesMap.logs.builder,
			queryData: initialQueriesMap.logs.builder.queryData.map((queryData) => ({
				...queryData,
				orderBy: [{ columnName, order }],
			})),
		},
	};
}

beforeEach(() => {
	jest.clearAllMocks();
});

describe('OrderBy', () => {
	it('shows the order of the staged query', () => {
		mockQueryBuilder(withOrder('timestamp', 'desc'));

		render(<OrderBy />);

		expect(screen.getByTestId('order-by-value')).toHaveTextContent(
			'timestamp:desc',
		);
	});

	it('suggests the fields of the audit source', () => {
		mockQueryBuilder(withOrder('timestamp', 'desc'));

		render(<OrderBy />);

		expect(screen.getByTestId('order-by-source')).toHaveTextContent('audit');
	});

	it('writes a chosen order to the query', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockQueryBuilder(withOrder('timestamp', 'desc'));
		render(<OrderBy />);

		await user.click(screen.getByTestId('order-by-pick'));

		expect(redirectWithQueryBuilderData).toHaveBeenCalledTimes(1);
		const [nextQuery] = redirectWithQueryBuilderData.mock.calls[0];
		expect(nextQuery.builder.queryData[0].orderBy).toStrictEqual([
			{ columnName: 'timestamp', order: 'asc' },
		]);
	});
});
