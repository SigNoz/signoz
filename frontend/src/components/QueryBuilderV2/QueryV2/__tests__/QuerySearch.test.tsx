import { EditorView } from '@uiw/react-codemirror';
import { getFieldKeySuggestions } from 'api/querySuggestions/getFieldKeySuggestions';
import { getFieldValueSuggestions } from 'api/querySuggestions/getFieldValueSuggestions';
import { initialQueriesMap } from 'constants/queryBuilder';
import { holdResponse } from 'tests/holdResponse';
import {
	act,
	fireEvent,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import { DataSource } from 'types/common/queryBuilder';

import QuerySearch from '../QuerySearch/QuerySearch';
import { mockCodeMirrorDomApis } from './codemirrorDomMocks';
import { findQueryEditorTextbox } from './queryEditorTextbox';

const EDITOR_TEST_ID = 'query-where-clause-editor';

// Mock DOM APIs that CodeMirror needs
beforeAll(() => {
	mockCodeMirrorDomApis();
});

jest.mock('hooks/useDarkMode', () => ({
	useIsDarkMode: (): boolean => false,
}));

jest.mock('hooks/queryBuilder/useQueryBuilder', () => {
	const handleRunQuery = jest.fn();
	return {
		__esModule: true,
		useQueryBuilder: (): { handleRunQuery: () => void } => ({ handleRunQuery }),
		handleRunQuery,
	};
});

jest.mock('api/querySuggestions/getFieldKeySuggestions', () => ({
	getFieldKeySuggestions: jest.fn().mockResolvedValue({
		status: 'success',
		data: { complete: true, keys: {} },
	}),
}));

jest.mock('api/querySuggestions/getFieldValueSuggestions', () => ({
	getFieldValueSuggestions: jest.fn().mockResolvedValue({
		status: 'success',
		data: {
			complete: true,
			values: {
				stringValues: [],
				numberValues: [],
				boolValues: [],
				relatedValues: [],
			},
		},
	}),
}));

// Note: We're NOT mocking CodeMirror here - using the real component
// This provides integration testing with the actual CodeMirror editor

const SAMPLE_KEY_TYPING = 'http.';
const SAMPLE_VALUE_TYPING_INCOMPLETE = "service.name = '";
const SAMPLE_STATUS_QUERY = "http.status_code = '200'";

describe('QuerySearch (Integration with Real CodeMirror)', () => {
	it('renders with placeholder', () => {
		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={initialQueriesMap.logs.builder.queryData[0]}
				dataSource={DataSource.LOGS}
			/>,
		);

		// CodeMirror renders a contenteditable div, so we check for the container
		expect(screen.getByTestId(EDITOR_TEST_ID)).toBeInTheDocument();
	});

	it('fetches key suggestions when typing a key (debounced)', async () => {
		// Use real timers for CodeMirror integration tests
		const mockedGetKeys = getFieldKeySuggestions as jest.MockedFunction<
			typeof getFieldKeySuggestions
		>;
		mockedGetKeys.mockClear();

		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={initialQueriesMap.logs.builder.queryData[0]}
				dataSource={DataSource.LOGS}
			/>,
		);

		// Find the CodeMirror editor contenteditable element
		const editor = await findQueryEditorTextbox();

		// Focus and type into the editor
		await userEvent.click(editor);
		await userEvent.type(editor, SAMPLE_KEY_TYPING);

		// Wait for debounced API call (300ms debounce + some buffer)
		await waitFor(() => expect(mockedGetKeys).toHaveBeenCalled(), {
			timeout: 2000,
		});
	});

	it('fetches value suggestions when editing value context', async () => {
		// Use real timers for CodeMirror integration tests
		const mockedGetValues = getFieldValueSuggestions as jest.MockedFunction<
			typeof getFieldValueSuggestions
		>;
		mockedGetValues.mockClear();
		mockedGetValues.mockResolvedValueOnce({
			status: 'success',
			data: {
				complete: true,
				values: {
					stringValues: ['payment-service'],
					numberValues: [200],
					boolValues: [],
					relatedValues: [],
				},
			},
		});

		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={initialQueriesMap.logs.builder.queryData[0]}
				dataSource={DataSource.LOGS}
			/>,
		);

		// Wait for CodeMirror to initialize
		const editor = await findQueryEditorTextbox();
		await userEvent.click(editor);
		await userEvent.type(editor, SAMPLE_VALUE_TYPING_INCOMPLETE);

		// Wait for debounced API call (300ms debounce + some buffer)
		await waitFor(() => expect(mockedGetValues).toHaveBeenCalled(), {
			timeout: 2000,
		});

		// the string and number values off the response both reach the dropdown
		await expect(
			screen.findByText('payment-service'),
		).resolves.toBeInTheDocument();
		await expect(screen.findByText('200')).resolves.toBeInTheDocument();
	});

	it('keeps the value suggestions open when the key suggestions load', async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		const { held, release } = holdResponse();
		const mockedGetKeys = jest.mocked(getFieldKeySuggestions);
		mockedGetKeys.mockClear();
		mockedGetKeys.mockImplementationOnce(async () => {
			await held;
			return { status: 'success', data: { complete: true, keys: {} } };
		});
		jest.mocked(getFieldValueSuggestions).mockResolvedValueOnce({
			status: 'success',
			data: {
				complete: true,
				values: {
					stringValues: ['payment-service'],
					numberValues: [],
					boolValues: [],
					relatedValues: [],
				},
			},
		});

		render(
			<QuerySearch
				onChange={jest.fn()}
				queryData={initialQueriesMap.logs.builder.queryData[0]}
				dataSource={DataSource.LOGS}
			/>,
		);

		const editor = await findQueryEditorTextbox();
		await user.click(editor);
		await user.type(editor, SAMPLE_VALUE_TYPING_INCOMPLETE);
		await screen.findByText('payment-service');
		await waitFor(() => expect(mockedGetKeys).toHaveBeenCalled());

		release();
		// Outlasts the 10 ms timer QuerySearch uses to reopen suggestions.
		await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
		// Outlasts the 100 ms CodeMirror waits before it queries suggestions again.
		await new Promise((resolve) => setTimeout(resolve, 150));

		expect(screen.getByText('payment-service')).toBeInTheDocument();
	});

	it('fetches key suggestions on mount for LOGS', async () => {
		// Use real timers for CodeMirror integration tests
		const mockedGetKeysOnMount = getFieldKeySuggestions as jest.MockedFunction<
			typeof getFieldKeySuggestions
		>;
		mockedGetKeysOnMount.mockClear();

		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={initialQueriesMap.logs.builder.queryData[0]}
				dataSource={DataSource.LOGS}
			/>,
		);

		// Wait for the mount fetch specifically. A debounced fetch from an earlier test
		// can still land after mockClear(), so waiting on "any call" would let this
		// assert against that one instead and make the result order-dependent.
		await waitFor(
			() =>
				expect(mockedGetKeysOnMount).toHaveBeenCalledWith(
					expect.objectContaining({ signal: DataSource.LOGS, searchText: '' }),
					undefined,
				),
			{ timeout: 2000 },
		);
	});

	it('leaves no unhandled rejection when the key suggestions request fails', async () => {
		const unhandled =
			jest.fn() as jest.MockedFunction<NodeJS.UnhandledRejectionListener>;
		process.on('unhandledRejection', unhandled);
		const mockedGetKeys = jest.mocked(getFieldKeySuggestions);
		mockedGetKeys.mockClear();
		mockedGetKeys.mockRejectedValueOnce(
			new Error('Request failed with status code 500'),
		);

		render(
			<QuerySearch
				onChange={jest.fn()}
				queryData={initialQueriesMap.logs.builder.queryData[0]}
				dataSource={DataSource.LOGS}
			/>,
		);

		await waitFor(() => expect(mockedGetKeys).toHaveBeenCalled(), {
			timeout: 2000,
		});
		await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
		process.off('unhandledRejection', unhandled);

		expect(unhandled).not.toHaveBeenCalled();
	});

	it('calls provided onRun on Mod-Enter', async () => {
		const onRun = jest.fn() as jest.MockedFunction<(q: string) => void>;

		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={initialQueriesMap.logs.builder.queryData[0]}
				dataSource={DataSource.LOGS}
				onRun={onRun}
			/>,
		);

		// Wait for CodeMirror to initialize
		const editor = await findQueryEditorTextbox();
		await userEvent.click(editor);
		await userEvent.type(editor, SAMPLE_STATUS_QUERY);

		// Use fireEvent for keyboard shortcuts as userEvent might not work well with CodeMirror
		const modKey = navigator.platform.includes('Mac') ? 'metaKey' : 'ctrlKey';
		fireEvent.keyDown(editor, {
			key: 'Enter',
			code: 'Enter',
			[modKey]: true,
			keyCode: 13,
		});

		await waitFor(() => expect(onRun).toHaveBeenCalled(), { timeout: 2000 });
	});

	it('does not render the run button by default', () => {
		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={initialQueriesMap.logs.builder.queryData[0]}
				dataSource={DataSource.LOGS}
				onRun={jest.fn()}
			/>,
		);

		expect(
			screen.queryByTestId('query-search-run-button'),
		).not.toBeInTheDocument();
	});

	it('calls onRun with the editor text when the run button is clicked', async () => {
		const onRun = jest.fn() as jest.MockedFunction<(q: string) => void>;

		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={{
					...initialQueriesMap.logs.builder.queryData[0],
					filter: { expression: SAMPLE_STATUS_QUERY },
				}}
				dataSource={DataSource.LOGS}
				onRun={onRun}
				showRunButton
			/>,
		);

		const editor = await findQueryEditorTextbox();
		await waitFor(() => expect(editor.textContent).toBe(SAMPLE_STATUS_QUERY));

		await userEvent.click(screen.getByTestId('query-search-run-button'));

		expect(onRun).toHaveBeenCalledWith(SAMPLE_STATUS_QUERY);
	});

	it('shows the locked scope as a chip in place of the scope icon', () => {
		const scope = "kind_string = 'Client' AND http_host = 'api.example.com'";
		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={initialQueriesMap.traces.builder.queryData[0]}
				dataSource={DataSource.TRACES}
				initialExpression={scope}
				showScopeChip
			/>,
		);

		const chip = screen.getByTestId('query-search-scope-chip');
		expect(chip).toHaveTextContent("http_host = 'api.example.com'");
		expect(chip).toHaveTextContent('+1');
		expect(chip).not.toHaveTextContent('kind_string');
		expect(
			screen.queryByTestId('query-search-initial-scope-label'),
		).not.toBeInTheDocument();
	});

	it('keeps the scope icon unless the chip is asked for', () => {
		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={initialQueriesMap.traces.builder.queryData[0]}
				dataSource={DataSource.TRACES}
				initialExpression="kind_string = 'Client'"
			/>,
		);

		expect(
			screen.queryByTestId('query-search-scope-chip'),
		).not.toBeInTheDocument();
		expect(
			screen.getByTestId('query-search-initial-scope-label'),
		).toBeInTheDocument();
	});

	it('shows the run button busy while the queries load', () => {
		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={initialQueriesMap.logs.builder.queryData[0]}
				dataSource={DataSource.LOGS}
				onRun={jest.fn()}
				showRunButton
				isLoadingQueries
			/>,
		);

		expect(screen.getByTestId('query-search-run-button')).toHaveAttribute(
			'aria-busy',
			'true',
		);
	});

	it('runs the locked scope combined with the editor text', async () => {
		const onRun = jest.fn() as jest.MockedFunction<(q: string) => void>;
		const scope = "kind_string = 'Client'";

		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={{
					...initialQueriesMap.traces.builder.queryData[0],
					filter: { expression: SAMPLE_STATUS_QUERY },
				}}
				dataSource={DataSource.TRACES}
				onRun={onRun}
				initialExpression={scope}
				showRunButton
			/>,
		);

		const editor = await findQueryEditorTextbox();
		await waitFor(() => expect(editor.textContent).toBe(SAMPLE_STATUS_QUERY));

		await userEvent.click(screen.getByTestId('query-search-run-button'));

		expect(onRun).toHaveBeenCalledWith(`${scope} AND (${SAMPLE_STATUS_QUERY})`);
	});

	it('initializes CodeMirror with expression from queryData.filter.expression on mount', async () => {
		const testExpression =
			"http.status_code >= 500 AND service.name = 'frontend'";
		const queryDataWithExpression = {
			...initialQueriesMap.logs.builder.queryData[0],
			filter: {
				expression: testExpression,
			},
		};

		render(
			<QuerySearch
				onChange={jest.fn() as jest.MockedFunction<(v: string) => void>}
				queryData={queryDataWithExpression}
				dataSource={DataSource.LOGS}
			/>,
		);

		// Wait for CodeMirror to initialize and the expression to be set
		const editorContent = await findQueryEditorTextbox();
		await waitFor(
			() => {
				// CodeMirror may render the text in multiple ways, check if it contains our expression
				const textContent = editorContent.textContent || '';
				expect(textContent).toContain('http.status_code');
				expect(textContent).toContain('service.name');
			},
			{ timeout: 3000 },
		);
	});

	it('handles queryData.filter.expression changes without triggering onChange', async () => {
		// Spy on CodeMirror's EditorView.dispatch, which is invoked when updateEditorValue
		// applies a programmatic change to the editor.
		const dispatchSpy = jest.spyOn(EditorView.prototype, 'dispatch');
		const initialExpression = "service.name = 'frontend'";
		const updatedExpression = "service.name = 'backend'";

		const onChange = jest.fn() as jest.MockedFunction<(v: string) => void>;

		const initialQueryData = {
			...initialQueriesMap.logs.builder.queryData[0],
			filter: {
				expression: initialExpression,
			},
		};

		const { rerender } = render(
			<QuerySearch
				onChange={onChange}
				queryData={initialQueryData}
				dataSource={DataSource.LOGS}
			/>,
		);

		// Wait for CodeMirror to initialize with the initial expression
		const editorContent = await findQueryEditorTextbox();
		await waitFor(
			() => {
				const textContent = editorContent.textContent || '';
				expect(textContent).toBe(initialExpression);
			},
			{ timeout: 3000 },
		);

		// Ensure the editor is explicitly blurred (not focused)
		// Blur the actual CodeMirror editor container so that QuerySearch's onBlur handler runs.
		// Note: In jsdom + CodeMirror we can't reliably assert the DOM text content changes when
		// the expression is updated programmatically, but we can assert that:
		// 1) The component continues to render, and
		// 2) No onChange is fired for programmatic updates.

		const updatedQueryData = {
			...initialQueryData,
			filter: {
				expression: updatedExpression,
			},
		};

		// Re-render with updated queryData.filter.expression
		rerender(
			<QuerySearch
				onChange={onChange}
				queryData={updatedQueryData}
				dataSource={DataSource.LOGS}
			/>,
		);

		// updateEditorValue should have resulted in a dispatch call + onChange should not have been called
		await waitFor(() => {
			expect(dispatchSpy).toHaveBeenCalled();
			expect(onChange).not.toHaveBeenCalled();
		});

		dispatchSpy.mockRestore();
	});

	it('does not crash when the expression contains CRLF line breaks (issue #5869)', async () => {
		const dispatchSpy = jest.spyOn(EditorView.prototype, 'dispatch');
		const onChange = jest.fn() as jest.MockedFunction<(v: string) => void>;
		const initialExpression = "service.name = 'frontend'";
		// Filtering on a multi-line log value (CRLF) used to throw
		// "RangeError: Selection points outside of document".
		const crlfExpression = "body CONTAINS 'line1\r\nline2\r\nline3'";

		const baseQueryData = {
			...initialQueriesMap.logs.builder.queryData[0],
			filter: { expression: initialExpression },
		};

		const { rerender } = render(
			<QuerySearch
				onChange={onChange}
				queryData={baseQueryData}
				dataSource={DataSource.LOGS}
			/>,
		);

		const editorContent = await findQueryEditorTextbox();
		await waitFor(
			() => {
				expect(editorContent.textContent || '').toBe(initialExpression);
			},
			{ timeout: 3000 },
		);

		rerender(
			<QuerySearch
				onChange={onChange}
				queryData={{ ...baseQueryData, filter: { expression: crlfExpression } }}
				dataSource={DataSource.LOGS}
			/>,
		);

		// The programmatic replace dispatched without throwing, and the selection anchor
		// stayed within the CRLF-normalized document (the bug set it past the end).
		await waitFor(() => {
			const spec = dispatchSpy.mock.calls
				.map(
					(call) =>
						call[0] as {
							selection?: { anchor?: number };
							changes?: { newLength?: number };
						},
				)
				.find((s) => s?.selection?.anchor != null && s?.changes?.newLength != null);
			expect(spec).toBeDefined();
			expect(spec?.selection?.anchor).toBeLessThanOrEqual(
				spec?.changes?.newLength as number,
			);
		});

		dispatchSpy.mockRestore();
	});

	it('fetches key suggestions for metrics even without aggregateAttribute.key when showFilterSuggestionsWithoutMetric is true', async () => {
		const mockedGetKeys = getFieldKeySuggestions as jest.MockedFunction<
			typeof getFieldKeySuggestions
		>;
		mockedGetKeys.mockClear();

		const queryData = {
			...initialQueriesMap.metrics.builder.queryData[0],
			aggregateAttribute: {
				key: '',
				dataType: DataTypes.String,
				type: 'string',
			},
		};

		render(
			<QuerySearch
				onChange={jest.fn()}
				queryData={queryData}
				dataSource={DataSource.METRICS}
				showFilterSuggestionsWithoutMetric
			/>,
		);

		await waitFor(
			() => {
				expect(mockedGetKeys).toHaveBeenCalled();
			},
			{ timeout: 2000 },
		);
	});
});
