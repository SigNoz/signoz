import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
	render,
	RenderResult,
	screen,
	waitFor,
	within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
	initialQueriesMap,
	initialQueryBuilderFormValues,
} from 'constants/queryBuilder';
import { TelemetrytypesTelemetryFieldValuesDTO } from 'api/generated/services/sigNoz.schemas';
import { DynamicVariableSuggestion } from 'providers/Dashboard/store/dynamicVariableSuggestions';
import { useFieldKeysSuggestion } from 'hooks/querySuggestions/useFieldKeysSuggestion';
import { useFieldValuesSuggestion } from 'hooks/querySuggestions/useFieldValuesSuggestion';
import { QueryBuilderContext } from 'providers/QueryBuilder';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import { FieldDataType, TelemetryFieldKey } from 'types/api/v5/queryRange';
import { DataSource } from 'types/common/queryBuilder';
import { NO_DELAY_USER_EVENT } from 'tests/test-utils';

import QueryBuilderSearchV2 from '../QueryBuilderSearchV2';

const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: false,
		},
	},
});

describe('Span scope selector', () => {
	it('should render span scope selector when hideSpanScopeSelector is false', () => {
		const { getByTestId } = render(
			<QueryClientProvider client={queryClient}>
				<QueryBuilderSearchV2
					query={{
						...initialQueryBuilderFormValues,
						dataSource: DataSource.TRACES,
					}}
					hideSpanScopeSelector={false}
					onChange={jest.fn()}
				/>
			</QueryClientProvider>,
		);

		expect(getByTestId('span-scope-selector')).toBeInTheDocument();
	});

	it('should not render span scope selector by default (i.e. when hideSpanScopeSelector is true)', () => {
		const { queryByTestId } = render(
			<QueryClientProvider client={queryClient}>
				<QueryBuilderSearchV2
					query={{
						...initialQueryBuilderFormValues,
						dataSource: DataSource.METRICS,
					}}
					onChange={jest.fn()}
				/>
			</QueryClientProvider>,
		);

		expect(queryByTestId('span-scope-selector')).not.toBeInTheDocument();
	});
});

const mockOnChange = jest.fn();
const mockHandleRunQuery = jest.fn();
const defaultProps = {
	query: {
		...initialQueriesMap.traces.builder.queryData[0],
		dataSource: DataSource.TRACES,
		queryName: 'traces_query',
	},
	onChange: mockOnChange,
};

const renderWithContext = (props = {}): RenderResult => {
	const mergedProps = { ...defaultProps, ...props };

	return render(
		<QueryClientProvider client={queryClient}>
			<QueryBuilderContext.Provider
				value={
					{
						currentQuery: initialQueriesMap.traces,
						handleRunQuery: mockHandleRunQuery,
					} as any
				}
			>
				<QueryBuilderSearchV2 {...mergedProps} />
			</QueryBuilderContext.Provider>
		</QueryClientProvider>,
	);
};

const getSearchCombobox = (): HTMLElement =>
	within(screen.getByTestId('qb-search-select')).getByRole('combobox');

const mockFieldKeys: TelemetryFieldKey[] = [
	{ name: 'http.status', fieldContext: 'attribute', fieldDataType: 'string' },
	{ name: 'service.name', fieldContext: 'attribute', fieldDataType: 'string' },
	{ name: 'name', fieldContext: 'span', fieldDataType: 'string' },
	{ name: 'user.id', fieldContext: 'body', fieldDataType: 'string' },
	{ name: 'isRoot', fieldContext: 'span', fieldDataType: 'bool' },
	{
		name: 'unmapped.attribute',
		fieldContext: 'attribute',
		fieldDataType: 'not-a-real-data-type' as FieldDataType,
	},
];

jest.mock('hooks/querySuggestions/useFieldKeysSuggestion', () => ({
	useFieldKeysSuggestion: jest.fn(() => ({
		data: mockFieldKeys,
		isFetching: false,
	})),
}));

const mockFieldValues: TelemetrytypesTelemetryFieldValuesDTO = {
	stringValues: ['200', '404', '500'],
	numberValues: [200, 404, 500],
};

jest.mock('hooks/querySuggestions/useFieldValuesSuggestion', () => ({
	useFieldValuesSuggestion: jest.fn(() => ({
		data: mockFieldValues,
		isFetching: false,
	})),
}));

jest.mock('hooks/useSafeNavigate', () => ({
	useSafeNavigate: (): any => ({
		safeNavigate: jest.fn(),
	}),
}));

// Mock the dynamic variables the open dashboard would publish
const dynamicVariableSuggestions = [
	{ name: 'service', attribute: 'service.name' },
];

jest.mock('hooks/dashboard/useDynamicVariableSuggestions', () => ({
	useDynamicVariableSuggestions: (): DynamicVariableSuggestion[] =>
		dynamicVariableSuggestions,
}));

describe('Suggestion Key -> Operator -> Value Flow', () => {
	it('should complete full flow from key selection to value', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderWithContext();

		const combobox = getSearchCombobox();

		// 1. Focus and type to trigger key suggestions
		await user.click(combobox);
		await user.type(combobox, 'http.');

		// Wait for dropdown to appear
		await screen.findByRole('listbox');

		// 2. Select a key from suggestions
		await user.click(await screen.findByText('http.status'));

		// Should show operator suggestions
		expect(screen.getByText('=')).toBeInTheDocument();
		expect(screen.getByText('!=')).toBeInTheDocument();

		// 3. Select an operator
		await user.click(screen.getByText('='));

		// Should show value suggestions
		expect(screen.getByText('200')).toBeInTheDocument();
		expect(screen.getByText('404')).toBeInTheDocument();
		expect(screen.getByText('500')).toBeInTheDocument();

		// 4. Select a value
		await user.click(screen.getByText('200'));

		// Verify final filter
		expect(mockOnChange).toHaveBeenCalledWith(
			expect.objectContaining({
				items: expect.arrayContaining([
					expect.objectContaining({
						key: expect.objectContaining({
							key: 'http.status',
							type: 'attribute',
							dataType: 'string',
						}),
						op: '=',
						value: '200',
					}),
				]),
			}),
		);
	});
});

describe('Operator suggestions for data types missing from the operators map', () => {
	it('should fall back to universal operators for a non-canonical data type', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderWithContext();

		const combobox = getSearchCombobox();

		await user.click(combobox);
		await user.type(combobox, 'unmapped.');

		await screen.findByRole('listbox');

		await user.click(await screen.findByText('unmapped.attribute'));

		expect(screen.getByText('=')).toBeInTheDocument();
		expect(screen.getByText('!=')).toBeInTheDocument();
		expect(screen.getByText('>')).toBeInTheDocument();
		expect(screen.getByText('<')).toBeInTheDocument();

		expect(screen.queryByText('REGEX')).not.toBeInTheDocument();

		await user.click(screen.getByText('='));

		expect(combobox).toHaveDisplayValue(/unmapped\.attribute =/);
	});
});

describe('Dynamic Variable Suggestions', () => {
	it('should suggest dynamic variable when key matches a variable attribute', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderWithContext();

		const combobox = getSearchCombobox();

		// Focus and type to trigger key suggestions for service.name
		await user.click(combobox);
		await user.type(combobox, 'service.');

		// Wait for dropdown to appear
		await screen.findByRole('listbox');

		// Select service.name key from suggestions
		await user.click(await screen.findByText('service.name'));

		// Select equals operator
		await user.click(screen.getByText('='));

		// Should show value suggestions including the dynamic variable
		// For 'service.name', we expect to see '$service' as the first suggestion
		const variableSuggestion = await screen.findByText('$service');
		expect(variableSuggestion).toBeInTheDocument();

		// Regular values should still be shown
		expect(screen.getByText('200')).toBeInTheDocument();
		expect(screen.getByText('404')).toBeInTheDocument();

		// Select the variable suggestion
		await user.click(variableSuggestion);

		// Verify the query was updated with the variable as value
		expect(mockOnChange).toHaveBeenCalledWith(
			expect.objectContaining({
				items: expect.arrayContaining([
					expect.objectContaining({
						key: expect.objectContaining({ key: 'service.name' }),
						op: '=',
						value: '$service',
					}),
				]),
			}),
		);
	});
});

describe('Filter chips', () => {
	const CHIP_LABEL = 'http.status = 200';
	const queryWithFilter = {
		...defaultProps.query,
		filters: {
			op: 'AND',
			items: [
				{
					id: 'f1',
					key: {
						key: 'http.status',
						dataType: DataTypes.String,
						type: 'tag',
						id: 'http.status--string--tag--false',
					},
					op: '=',
					value: '200',
				},
			],
		},
	};

	beforeEach(() => {
		mockOnChange.mockClear();
	});

	it('removes the filter once when the chip close button is clicked', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderWithContext({ query: queryWithFilter });

		await user.click(
			screen.getByRole('button', { name: `Remove ${CHIP_LABEL}` }),
		);

		expect(mockOnChange).toHaveBeenCalledTimes(1);
		expect(mockOnChange).toHaveBeenCalledWith(
			expect.objectContaining({ items: [] }),
		);
	});

	it('moves the filter into the search input when the chip body is clicked', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderWithContext({ query: queryWithFilter });

		await user.click(screen.getByText(CHIP_LABEL));

		expect(
			screen.queryByRole('button', { name: `Remove ${CHIP_LABEL}` }),
		).not.toBeInTheDocument();
		expect(getSearchCombobox()).toHaveDisplayValue(CHIP_LABEL);
	});
});

describe('Key fetch context', () => {
	it('limits keys to the aggregate attribute context, as the resource filter needs', () => {
		renderWithContext({
			query: {
				...defaultProps.query,
				aggregateAttribute: {
					...defaultProps.query.aggregateAttribute,
					type: 'resource',
				},
			},
		});

		expect(useFieldKeysSuggestion).toHaveBeenLastCalledWith(
			expect.objectContaining({ fieldContext: 'resource' }),
			undefined,
			expect.anything(),
		);
	});

	it('fetches keys from every context when the aggregate attribute has no type', () => {
		renderWithContext();

		expect(useFieldKeysSuggestion).toHaveBeenLastCalledWith(
			expect.objectContaining({ fieldContext: undefined }),
			undefined,
			expect.anything(),
		);
	});
});

describe('Keys the legacy filter builders cannot read', () => {
	it('does not suggest body JSON keys or span search scope selectors', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderWithContext();

		const combobox = getSearchCombobox();
		await user.click(combobox);
		await user.type(combobox, 'user');
		await screen.findByRole('listbox');

		await expect(screen.findByText('http.status')).resolves.toBeInTheDocument();
		expect(screen.queryByText('user.id')).not.toBeInTheDocument();
		expect(screen.queryByText('isRoot')).not.toBeInTheDocument();
	});
});

describe('Span field keys', () => {
	it('marks span fields as columns and looks up their values in the span context', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderWithContext();

		const combobox = getSearchCombobox();
		await user.click(combobox);
		await user.type(combobox, 'nam');
		await screen.findByRole('listbox');
		await user.click(await screen.findByText('name'));
		await user.click(screen.getByText('='));

		await waitFor(() =>
			expect(jest.mocked(useFieldValuesSuggestion)).toHaveBeenLastCalledWith(
				expect.objectContaining({ name: 'name', fieldContext: 'span' }),
				undefined,
				expect.anything(),
			),
		);

		await user.click(screen.getByText('200'));

		expect(mockOnChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				items: expect.arrayContaining([
					expect.objectContaining({
						key: expect.objectContaining({
							key: 'name',
							type: 'span',
							isColumn: true,
						}),
					}),
				]),
			}),
		);
	});
});
