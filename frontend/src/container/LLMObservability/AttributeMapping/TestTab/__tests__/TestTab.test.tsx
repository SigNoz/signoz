import { rest, server } from 'mocks-server/server';
import get from 'api/browser/localstorage/get';
import remove from 'api/browser/localstorage/remove';
import set from 'api/browser/localstorage/set';
import { LOCALSTORAGE } from 'constants/localStorage';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';
import { mockUseAuthZGrantAll } from 'lib/authz/utils/authz-test-utils';
import { act, render, screen, userEvent, waitFor } from 'tests/test-utils';

jest.mock('components/CodeEditor', () => ({
	__esModule: true,
	default: ({
		value,
		onChange,
	}: {
		value: string;
		onChange: (next?: string) => void;
	}): JSX.Element => (
		<textarea
			aria-label="json-editor"
			data-testid="code-editor"
			value={value}
			onChange={(e): void => onChange(e.target.value)}
		/>
	),
}));

jest.mock('lib/authz/hooks/useAuthZ/useAuthZ');
const mockedUseAuthZ = useAuthZ as jest.MockedFunction<typeof useAuthZ>;

import { useAttributeMappingEditor } from '../../hooks/useAttributeMappingEditor';
import { SAMPLE_SPAN_JSON } from '../spanInputStorage';
import TestTab from '../TestTab';
import { useTestSpanMapper } from '../useTestSpanMapper';
import {
	GROUPS_ENDPOINT,
	makeGroupsResponse,
	makeTestResponse,
	mockGroups,
	TEST_ENDPOINT,
} from '../../__tests__/fixtures';

const SAMPLE_SPAN = JSON.parse(SAMPLE_SPAN_JSON) as {
	attributes: Record<string, unknown>;
	resource: Record<string, unknown>;
};

const MAPPED_ATTRIBUTE_KEY = 'gen_ai.content.prompt';

// Deriving from the sample keeps exactly one key added, so the single `populated` badge assertion below stays exact.
const RESULT_SPAN = {
	attributes: {
		...SAMPLE_SPAN.attributes,
		[MAPPED_ATTRIBUTE_KEY]: SAMPLE_SPAN.attributes['input.value'],
	},
	resource: SAMPLE_SPAN.resource,
};

const EDITED_SPAN_JSON = `{
  "attributes": {
    "gen_ai.request.model": "claude-opus-5"
  },
  "resource": {
    "service.name": "my-edited-gateway"
  }
}`;

const SPAN_WITH_EXTRA_KEY_JSON = `{
  "attributes": {
    "input.value": "What is quantum computing?"
  },
  "resource": {
    "service.name": "llm-gateway"
  },
  "demo": {
    "name": "demo"
  }
}`;

const EXTRA_KEY_RESULT_SPAN = {
	attributes: {
		'input.value': 'What is quantum computing?',
		[MAPPED_ATTRIBUTE_KEY]: 'What is quantum computing?',
	},
	resource: { 'service.name': 'llm-gateway' },
};

const SPAN_INPUT_KEY = LOCALSTORAGE.LLM_ATTRIBUTE_MAPPING_TEST_SPAN;

function TestTabWithEditor(): JSX.Element {
	const editor = useAttributeMappingEditor();
	const spanTest = useTestSpanMapper(editor.snapshot, editor.groups);
	return <TestTab spanTest={spanTest} />;
}

describe('TestTab — sample-span flow', () => {
	beforeEach(() => {
		window.history.pushState(null, '', '/');
		remove(SPAN_INPUT_KEY);
		server.use(
			rest.get(GROUPS_ENDPOINT, (_req, res, ctx) =>
				res(ctx.status(200), ctx.json(makeGroupsResponse(mockGroups))),
			),
		);
		mockedUseAuthZ.mockImplementation(mockUseAuthZGrantAll);
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('runs the sample span through the mappers and renders the populated result', async () => {
		const user = userEvent.setup();
		server.use(
			rest.post(TEST_ENDPOINT, (_req, res, ctx) =>
				res(ctx.status(200), ctx.json(makeTestResponse([RESULT_SPAN]))),
			),
		);

		render(<TestTabWithEditor />);

		const runBtn = await screen.findByTestId('run-test-button');
		expect(screen.getByTestId('test-results-placeholder')).toBeInTheDocument();

		await user.click(runBtn);

		await expect(
			screen.findByTestId('test-results'),
		).resolves.toBeInTheDocument();
		expect(screen.getByTestId('test-result-0')).toBeInTheDocument();
		expect(screen.getByTestId('test-result-0-attributes')).toHaveTextContent(
			MAPPED_ATTRIBUTE_KEY,
		);
		expect(screen.getByText('populated')).toBeInTheDocument();
		expect(screen.queryByTestId('test-error')).not.toBeInTheDocument();
	});

	it('trims extra top-level keys and sends only the envelope', async () => {
		const user = userEvent.setup();
		let body: { spans?: { attributes?: Record<string, unknown> }[] } | undefined;
		server.use(
			rest.post(TEST_ENDPOINT, async (req, res, ctx) => {
				body = await req.json();
				return res(
					ctx.status(200),
					ctx.json(makeTestResponse([EXTRA_KEY_RESULT_SPAN])),
				);
			}),
		);

		render(<TestTabWithEditor />);

		const runBtn = await screen.findByTestId('run-test-button');

		await user.clear(screen.getByTestId('code-editor'));
		await user.paste(SPAN_WITH_EXTRA_KEY_JSON);

		await waitFor(() =>
			expect(screen.getByTestId('code-editor')).toHaveValue(
				SPAN_WITH_EXTRA_KEY_JSON,
			),
		);
		expect(screen.queryByTestId('test-input-error')).not.toBeInTheDocument();

		await user.click(runBtn);

		await expect(
			screen.findByTestId('test-results'),
		).resolves.toBeInTheDocument();
		expect(body?.spans?.[0]?.attributes).toStrictEqual({
			'input.value': 'What is quantum computing?',
		});
		expect(screen.getByTestId('test-result-0-attributes')).toHaveTextContent(
			MAPPED_ATTRIBUTE_KEY,
		);
		expect(screen.getByTestId('test-result-0-resource')).toBeInTheDocument();
		expect(screen.getByText('populated')).toBeInTheDocument();
	});

	it('surfaces a backend error and renders no results', async () => {
		const user = userEvent.setup();
		server.use(
			rest.post(TEST_ENDPOINT, (_req, res, ctx) =>
				res(
					ctx.status(500),
					ctx.json({ error: { message: 'span mapper test failed' } }),
				),
			),
		);

		render(<TestTabWithEditor />);

		await user.click(await screen.findByTestId('run-test-button'));

		await expect(screen.findByTestId('test-error')).resolves.toHaveTextContent(
			'span mapper test failed',
		);
		expect(screen.queryByTestId('test-results')).not.toBeInTheDocument();
	});

	it('persists an edited span to local storage and restores it on remount', async () => {
		jest.useFakeTimers();
		const user = userEvent.setup({
			advanceTimers: (ms) => jest.advanceTimersByTime(ms),
		});
		const { unmount } = render(<TestTabWithEditor />);

		const editor = await screen.findByTestId('code-editor');
		expect(editor).toHaveValue(SAMPLE_SPAN_JSON);

		await user.clear(editor);
		await user.paste(EDITED_SPAN_JSON);
		expect(get(SPAN_INPUT_KEY)).toBeFalsy();

		act(() => {
			jest.advanceTimersByTime(500);
		});
		expect(get(SPAN_INPUT_KEY)).toBe(EDITED_SPAN_JSON);

		unmount();
		render(<TestTabWithEditor />);

		await expect(screen.findByTestId('code-editor')).resolves.toHaveValue(
			EDITED_SPAN_JSON,
		);
	});

	it('resets to the sample span and clears the persisted input', async () => {
		const user = userEvent.setup();
		set(SPAN_INPUT_KEY, EDITED_SPAN_JSON);

		render(<TestTabWithEditor />);

		const resetBtn = await screen.findByTestId('reset-template-button');

		expect(screen.getByTestId('code-editor')).toHaveValue(EDITED_SPAN_JSON);
		expect(resetBtn).not.toHaveAttribute('aria-disabled', 'true');

		await user.click(resetBtn);

		expect(screen.getByTestId('code-editor')).toHaveValue(SAMPLE_SPAN_JSON);
		expect(get(SPAN_INPUT_KEY)).toBeFalsy();
		expect(resetBtn).toHaveAttribute('aria-disabled', 'true');
	});
});
