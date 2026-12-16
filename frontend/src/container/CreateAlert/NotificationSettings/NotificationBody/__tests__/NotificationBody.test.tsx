import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { EditorView } from '@uiw/react-codemirror';
import { mockCodeMirrorDomApis } from 'components/QueryBuilderV2/QueryV2/__tests__/codemirrorDomMocks';
import { initialQueriesMap } from 'constants/queryBuilder';
import * as createAlertContext from 'container/CreateAlert/context';
import {
	INITIAL_ALERT_THRESHOLD_STATE,
	INITIAL_CRITICAL_THRESHOLD,
} from 'container/CreateAlert/context/constants';
import type { ICreateAlertContextProps } from 'container/CreateAlert/context/types';
import { createMockAlertContextState } from 'container/CreateAlert/EvaluationSettings/__tests__/testUtils';
import { resetMockTemplateEditor } from 'api/notificationTemplates/mocks/backend';
import {
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from 'pages/AlertList/NotificationTemplates/mocks';
import { EXAMPLE_TEMPLATES } from 'pages/AlertList/NotificationTemplates/components/NotificationTemplateEditor/templateHelp';
import {
	act,
	fireEvent,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import NotificationBody from '../NotificationBody';

beforeAll(() => {
	mockCodeMirrorDomApis();
});

jest.mock('hooks/useDebounce', () => ({
	__esModule: true,
	default: <T,>(value: T): T => value,
}));

jest.mock('hooks/useDarkMode', () => ({
	useIsDarkMode: (): boolean => true,
}));

const metricsQuery = initialQueriesMap.metrics;
const mockQueryWithGroupBy = {
	...metricsQuery,
	builder: {
		...metricsQuery.builder,
		queryData: [
			{
				...metricsQuery.builder.queryData[0],
				groupBy: [{ key: 'service.name', type: 'resource' }],
			},
		],
	},
};

jest.mock('hooks/queryBuilder/useQueryBuilder', () => ({
	useQueryBuilder: (): { currentQuery: typeof mockQueryWithGroupBy } => ({
		currentQuery: mockQueryWithGroupBy,
	}),
}));

const mockSetNotificationSettings = jest.fn();

// Edit mode by default: a new rule is pre-filled with the default body.
function renderMessage(
	notificationBody = '',
	overrides: Partial<ICreateAlertContextProps> = { isEditMode: true },
): void {
	jest.spyOn(createAlertContext, 'useCreateAlertState').mockReturnValue(
		createMockAlertContextState({
			notificationSettings: {
				...createMockAlertContextState().notificationSettings,
				notificationBody,
			},
			setNotificationSettings: mockSetNotificationSettings,
			...overrides,
		}),
	);
	render(<NotificationBody />);
}

const routedToSlack = {
	isEditMode: true,
	thresholdState: {
		...INITIAL_ALERT_THRESHOLD_STATE,
		thresholds: [{ ...INITIAL_CRITICAL_THRESHOLD, channels: ['ops-slack'] }],
	},
};

const getView = (): EditorView => {
	const view = EditorView.findFromDOM(
		screen.getByTestId('notification-body-markdown'),
	);
	if (!view) {
		throw new Error('editor view not mounted');
	}
	return view;
};

const documentText = (): string => getView().state.doc.toString();

describe('NotificationBody', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		resetMockTemplateEditor();
		resetMockNotificationTemplates();
	});

	it('shows the saved body in the editor', async () => {
		renderMessage('Existing message');

		await waitFor(() => expect(documentText()).toBe('Existing message'));
	});

	it('saves each edit as the body', async () => {
		renderMessage();
		await waitFor(() => expect(documentText()).toBe(''));

		act(() => {
			getView().dispatch({ changes: { from: 0, insert: 'x' } });
		});

		expect(mockSetNotificationSettings).toHaveBeenLastCalledWith({
			type: 'SET_NOTIFICATION_BODY',
			payload: 'x',
		});
	});

	it('inserts a helper block with its condition selected', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();

		await user.click(screen.getByTestId('template-insert-block'));
		// fireEvent: userEvent's pointer path walks DOM selection APIs the
		// CodeMirror mocks stub out.
		fireEvent.click(await screen.findByTestId('template-block-if'));

		await waitFor(() =>
			expect(documentText()).toBe('{{ if $alert.is_firing }}\n\n{{ end }}'),
		);
		const { from, to } = getView().state.selection.main;
		expect(documentText().slice(from, to)).toBe('$alert.is_firing');
	});

	it('inserts the picked example from the help sidebar', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();

		await user.click(screen.getByTestId('template-add-example'));
		fireEvent.click(
			await screen.findByTestId('template-example-firing-vs-resolved'),
		);

		const example = EXAMPLE_TEMPLATES.find(
			({ id }) => id === 'firing-vs-resolved',
		);
		await waitFor(() => expect(documentText()).toBe(example?.text));
	});

	it('offers the query group-by keys as label variables', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();

		await user.click(screen.getByTestId('markdown-insert-variable'));

		await expect(
			screen.findByTestId('markdown-variable-labels.service.name'),
		).resolves.toHaveTextContent('$labels.service.nameLABEL');
	});

	it('lists the variables the variables API returns', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();

		await user.click(screen.getByTestId('markdown-insert-variable'));

		await expect(
			screen.findByTestId('markdown-variable-alert.fingerprint'),
		).resolves.toHaveTextContent('$alert.fingerprintALERT');
	});

	it('underlines a variable the preview reports as unknown', async () => {
		renderMessage('Hello $servce');

		await expect(
			screen.findByTitle('Missing on every alert; shown as <unknown/missing>'),
		).resolves.toHaveTextContent('$servce');
	});

	it('suggests variables when $ is typed', async () => {
		renderMessage();
		// Autocomplete reads the variables once the API has answered.
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		await user.click(screen.getByTestId('markdown-insert-variable'));
		await screen.findByTestId('markdown-variable-alert.fingerprint');
		await user.keyboard('{Escape}');

		act(() => {
			getView().dispatch({
				changes: { from: 0, insert: '$' },
				selection: { anchor: 1 },
				userEvent: 'input.type',
			});
		});

		// The completion list is CodeMirror's markup, with no test ID of ours.
		await expect(screen.findByRole('listbox')).resolves.toHaveTextContent(
			'$labels.service.name',
		);
	});

	it("shows a saved rule's summary and description read-only", () => {
		renderMessage('', {
			isEditMode: true,
			notificationSettings: {
				...createMockAlertContextState().notificationSettings,
				description: '',
				legacyAnnotations: { summary: 'Checkout down', description: 'Old body' },
			},
		});

		expect(screen.getByTestId('legacy-annotation-summary')).toHaveTextContent(
			'Checkout down',
		);
		expect(screen.getByTestId('legacy-annotation-description')).toHaveTextContent(
			'Old body',
		);
	});

	it('shows no summary or description on a new rule', () => {
		renderMessage('', { isEditMode: false });

		expect(screen.queryByTestId('legacy-annotations')).not.toBeInTheDocument();
	});

	it('turns on sample logs and traces from the switch', () => {
		renderMessage();

		// fireEvent: userEvent's pointer path walks DOM selection APIs the
		// CodeMirror mocks stub out.
		fireEvent.click(screen.getByTestId('notification-include-samples'));

		expect(mockSetNotificationSettings).toHaveBeenLastCalledWith({
			type: 'SET_INCLUDE_SAMPLES',
			payload: true,
		});
	});

	it('hides the help sidebar from the toolbar toggle', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();
		expect(screen.getByTestId('template-help-sidebar')).toBeInTheDocument();

		await user.click(screen.getByTestId('template-help-toggle'));

		expect(screen.queryByTestId('template-help-sidebar')).not.toBeInTheDocument();
	});

	it("pre-fills a new rule with its signal's default body", async () => {
		renderMessage('', { isEditMode: false });

		const metricsDefault = NOTIFICATION_TEMPLATE_SEEDS.find(
			({ id }) => id === 'default-metrics',
		);
		await waitFor(() =>
			expect(mockSetNotificationSettings).toHaveBeenCalledWith({
				type: 'SET_NOTIFICATION_BODY',
				payload: metricsDefault?.body,
			}),
		);
	});

	it('keeps the saved body of an existing rule', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage('');

		// Once the API-backed variables show, the template queries have settled.
		await user.click(screen.getByTestId('markdown-insert-variable'));
		await screen.findByTestId('markdown-variable-alert.fingerprint');

		expect(mockSetNotificationSettings).not.toHaveBeenCalled();
	});

	it('previews one rendered body per firing series', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage('$labels.service.name at $alert.value', routedToSlack);

		await user.click(
			screen.getByTestId('notification-template-tabs-item-preview'),
		);

		const bodies = await screen.findAllByTestId('template-preview-body');
		expect(bodies.map((body) => body.textContent)).toStrictEqual([
			'checkout at 2.41',
			'payments at 3.08',
		]);
	});

	it('previews the resolved branch from the status toggle', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage(
			'{{ if $alert.is_firing }}down{{ else }}up{{ end }}',
			routedToSlack,
		);

		await user.click(
			screen.getByTestId('notification-template-tabs-item-preview'),
		);
		await screen.findAllByTestId('template-preview-body');
		await user.click(screen.getByTestId('template-preview-status-resolved'));

		await waitFor(() =>
			expect(
				screen.getAllByTestId('template-preview-body').map((b) => b.textContent),
			).toStrictEqual(['up', 'up']),
		);
	});

	it('says when the rule notifies no channel', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage('Hello');

		await user.click(
			screen.getByTestId('notification-template-tabs-item-preview'),
		);

		await expect(
			screen.findByTestId('template-preview-no-channels'),
		).resolves.toBeInTheDocument();
	});

	it("lists the templates for the rule's signal", async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();

		await user.click(screen.getByTestId('notification-browse-templates'));

		await screen.findByTestId('template-library-card-default-metrics');
		expect(
			screen
				.getAllByTestId(/^template-library-card-/)
				.map(({ dataset }) => dataset.testid),
		).toStrictEqual(
			NOTIFICATION_TEMPLATE_SEEDS.filter(
				({ alertType }) => alertType === RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
			).map(({ id }) => `template-library-card-${id}`),
		);
	});

	it("lists every signal's templates under All", async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();

		await user.click(screen.getByTestId('notification-browse-templates'));
		await user.click(await screen.findByTestId('template-library-scope-all'));

		await expect(
			screen.findByTestId('template-library-card-default-logs'),
		).resolves.toBeInTheDocument();
	});

	it('filters templates by the search term', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();

		await user.click(screen.getByTestId('notification-browse-templates'));
		await screen.findByTestId('template-library-card-default-metrics');
		// fireEvent: typing walks the DOM selection APIs the CodeMirror mocks stub out.
		fireEvent.change(screen.getByTestId('template-library-search-field'), {
			target: { value: 'pager' },
		});

		expect(
			screen
				.getAllByTestId(/^template-library-card-/)
				.map(({ dataset }) => dataset.testid),
		).toStrictEqual(['template-library-card-tpl-oncall-brief']);
	});

	it('replaces the message with the template used', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage('Old message');
		await waitFor(() => expect(documentText()).toBe('Old message'));

		await user.click(screen.getByTestId('notification-browse-templates'));
		fireEvent.click(
			await screen.findByTestId('template-library-apply-tpl-oncall-brief'),
		);

		const oncall = NOTIFICATION_TEMPLATE_SEEDS.find(
			({ id }) => id === 'tpl-oncall-brief',
		);
		await waitFor(() => expect(documentText()).toBe(oncall?.body));
		expect(
			screen.queryByTestId('template-library-card-default-metrics'),
		).not.toBeInTheDocument();
	});
});
