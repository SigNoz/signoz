import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import { QueryBuilderContextType } from 'types/common/queryBuilder';
import { Query, TagFilterItem } from 'types/api/queryBuilder/queryBuilderData';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import {
	DEFAULT_USE_FIELD_APIS,
	mockFieldsValuesAPI,
	setupServer,
} from '../../FilterRenderers/Checkbox/v2/CheckboxFilterV2.testUtils';
import { QuickFiltersSource } from '../../types';
import ColumnFieldFilter from '../ColumnFieldFilter';

setupServer();

const EMAIL = 'signoz.principal.email';
const TEST_ID = `column-filter-${EMAIL}`;

const redirectWithQueryBuilderData = jest.fn() as jest.MockedFunction<
	QueryBuilderContextType['redirectWithQueryBuilderData']
>;

function renderFilter(items: TagFilterItem[] = []): void {
	const { logs } = initialQueriesMap;
	const query: Query = {
		...logs,
		builder: {
			...logs.builder,
			queryData: [{ ...logs.builder.queryData[0], filters: { items, op: 'AND' } }],
		},
	};

	render(
		<ColumnFieldFilter
			field={{ name: EMAIL, fieldContext: 'attribute', fieldDataType: 'string' }}
			label="Signoz Principal Email"
			quickFilterSource={QuickFiltersSource.AUDIT_LOGS}
			useFieldApis={DEFAULT_USE_FIELD_APIS}
		/>,
		undefined,
		{
			queryBuilderOverrides: {
				currentQuery: query,
				stagedQuery: query,
				panelType: PANEL_TYPES.LIST,
				lastUsedQuery: 0,
				redirectWithQueryBuilderData,
			},
		},
	);
}

describe('ColumnFieldFilter', () => {
	beforeEach(() => {
		redirectWithQueryBuilderData.mockClear();
		mockFieldsValuesAPI({ stringValues: ['alice@acme.com', 'bob@acme.com'] });
	});

	it('is active when the query filters on the field', () => {
		renderFilter([
			{
				id: '1',
				key: { key: EMAIL, type: 'tag' },
				op: 'in',
				value: ['alice@acme.com'],
			},
		]);

		expect(screen.getByTestId(`${TEST_ID}-slot`)).toHaveAttribute(
			'data-active',
			'true',
		);
	});

	it('is not active when the query filters on another field', () => {
		renderFilter([
			{
				id: '1',
				key: { key: 'event_name', type: null },
				op: 'in',
				value: ['signoz.audit.create'],
			},
		]);

		expect(screen.getByTestId(`${TEST_ID}-slot`)).toHaveAttribute(
			'data-active',
			'false',
		);
	});

	it('filters the query on the clicked value', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderFilter();

		await user.click(screen.getByTestId(TEST_ID));
		await user.click(
			await screen.findByTestId('checkbox-value-button-alice@acme.com'),
		);

		const query = redirectWithQueryBuilderData.mock.calls[0]?.[0] as Query;
		expect(query.builder.queryData[0].filters?.items).toStrictEqual([
			expect.objectContaining({
				key: expect.objectContaining({ key: EMAIL }),
				op: 'in',
				value: 'alice@acme.com',
			}),
		]);
	});
});
