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
import { resetMockTemplateEditor } from 'mocks-server/__mockdata__/templateEditor/handlers';
import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import {
	mockNotificationTemplates,
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from 'mocks-server/__mockdata__/notificationTemplates';
import { server } from 'mocks-server/server';
import { NotificationTemplateListPermission } from 'lib/authz/hooks/useAuthZ/permissions/notification-template.permissions';
import {
	setupAuthzAdmin,
	setupAuthzDeny,
} from 'lib/authz/utils/authz-test-utils';
import { NOTIFICATION_TEMPLATES_LIST_ROUTE } from 'pages/AlertList/NotificationTemplates/constants';
import { AlertTypes } from 'types/api/alerts/alertTypes';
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

function renderMessage(
	notificationBody = '',
	overrides: Partial<ICreateAlertContextProps> = {},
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
		server.use(setupAuthzAdmin());
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('shows the saved body in the editor', async () => {
		renderMessage('Existing message');

		await waitFor(() => expect(documentText()).toBe('Existing message'));
	});

	it('saves each edit as the body', async () => {
		renderMessage('down');
		await waitFor(() => expect(documentText()).toBe('down'));

		act(() => {
			getView().dispatch({ changes: { from: 0, insert: 'x' } });
		});

		expect(mockSetNotificationSettings).toHaveBeenLastCalledWith({
			type: 'SET_NOTIFICATION_BODY',
			payload: 'xdown',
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

	it('turns on sample logs and traces from the switch', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();

		// Clicks start a text selection, which the CodeMirror range mock can't take.
		act(() => screen.getByTestId('notification-include-samples').focus());
		await user.keyboard(' ');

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

	const rowIds = (): string[] =>
		screen
			.getAllByTestId(/^template-library-row-/)
			.map(({ dataset }) => dataset.testid ?? '');

	const CUSTOM = NOTIFICATION_TEMPLATE_SEEDS.filter(
		({ type }) => type === 'custom',
	);
	const MANAGED = NOTIFICATION_TEMPLATE_SEEDS.filter(
		({ type }) => type === 'managed',
	);

	it("lists the rule's signal's templates with their descriptions, last updated first", async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();

		await user.click(screen.getByTestId('notification-browse-templates'));
		await screen.findByTestId('template-library-table');

		expect(rowIds()).toStrictEqual([
			'template-library-row-tpl-pod-restarts',
			'template-library-row-tpl-oncall-brief',
			'template-library-row-default-metrics',
		]);
		const [first] = CUSTOM;
		expect(
			screen.getByTestId(`template-row-${first.id}-description`),
		).toHaveTextContent(first.description ?? '');
	});

	it('filters the templates by the search term', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();

		await user.click(screen.getByTestId('notification-browse-templates'));
		await screen.findByTestId('template-library-table');
		await user.type(screen.getByTestId('template-library-search-field'), 'pager');

		expect(rowIds()).toStrictEqual(['template-library-row-tpl-oncall-brief']);
	});

	it('keeps the picked sort through a search', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();
		await user.click(screen.getByTestId('notification-browse-templates'));
		await screen.findByTestId('template-library-table');
		expect(screen.getByTitle('Last Updated')).toHaveAttribute(
			'data-sort',
			'descending',
		);

		await user.click(screen.getByTitle('Name'));
		const search = screen.getByTestId('template-library-search-field');
		await user.type(search, 'zzz');
		await user.click(await screen.findByTestId('no-results-clear-button'));

		expect(screen.getByTitle('Name')).toHaveAttribute('data-sort', 'ascending');
		expect(rowIds()).toStrictEqual([
			'template-library-row-tpl-pod-restarts',
			'template-library-row-default-metrics',
			'template-library-row-tpl-oncall-brief',
		]);
	});

	it('asks for the list permission instead of the templates without it', async () => {
		server.use(setupAuthzDeny(NotificationTemplateListPermission));
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();

		await user.click(screen.getByTestId('notification-browse-templates'));

		await expect(
			screen.findByTestId('permission-denied-callout'),
		).resolves.toBeInTheDocument();
		expect(
			screen.queryByTestId('template-library-table'),
		).not.toBeInTheDocument();
	});

	it('loads the templates again from Refresh after a failure', async () => {
		resetMockNotificationTemplates(NOTIFICATION_TEMPLATE_SEEDS, 'error');
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage();
		await user.click(screen.getByTestId('notification-browse-templates'));
		const refresh = await screen.findByTestId('error-refresh-button');

		resetMockNotificationTemplates();
		await user.click(refresh);

		await expect(
			screen.findByTestId('template-library-table'),
		).resolves.toBeInTheDocument();
	});

	it.each([
		[
			'the team has templates',
			NOTIFICATION_TEMPLATE_SEEDS,
			'template-library-manage',
		],
		['the team has none', MANAGED, 'template-library-empty-manage'],
	])(
		'opens the templates list in a new tab from Manage templates when %s',
		async (_, templates, testId) => {
			resetMockNotificationTemplates(templates);
			const open = jest.spyOn(window, 'open').mockImplementation(() => null);
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			renderMessage();

			await user.click(screen.getByTestId('notification-browse-templates'));
			await user.click(await screen.findByTestId(testId));

			expect(open).toHaveBeenCalledWith(
				expect.stringContaining(NOTIFICATION_TEMPLATES_LIST_ROUTE),
				'_blank',
			);
			open.mockRestore();
		},
	);

	it('replaces the message with the body of the row clicked', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage('Old message');
		await waitFor(() => expect(documentText()).toBe('Old message'));

		await user.click(screen.getByTestId('notification-browse-templates'));
		// fireEvent: a click on text starts a selection, which the CodeMirror range
		// mock can't take.
		fireEvent.click(
			await screen.findByTestId('template-row-tpl-oncall-brief-name'),
		);

		const oncall = CUSTOM.find(({ id }) => id === 'tpl-oncall-brief');
		await waitFor(() => expect(documentText()).toBe(oncall?.body));
		expect(
			screen.queryByTestId('template-library-table'),
		).not.toBeInTheDocument();
	});

	const inUseIds = (): string[] =>
		screen
			.queryAllByTestId(/^template-row-.*-in-use$/)
			.map(({ dataset }) => dataset.testid ?? '');

	it('marks the template whose body the rule uses as In use', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const [oncall] = CUSTOM;
		renderMessage(oncall.body);

		await user.click(screen.getByTestId('notification-browse-templates'));
		await screen.findByTestId('template-library-table');

		expect(inUseIds()).toStrictEqual([`template-row-${oncall.id}-in-use`]);
	});

	it('lists only logs templates for a logs rule', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage('', { alertType: AlertTypes.LOGS_BASED_ALERT });

		await user.click(screen.getByTestId('notification-browse-templates'));
		await screen.findByTestId('template-library-table');

		expect(rowIds()).toStrictEqual([
			'template-library-row-tpl-payments-oncall',
			'template-library-row-default-logs',
		]);
	});

	it("offers SigNoz's template for the rule's signal when the team has none", async () => {
		resetMockNotificationTemplates(MANAGED);
		const [metricsManaged] = MANAGED.filter(
			({ alertType }) => alertType === RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
		);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage('Old message');
		await waitFor(() => expect(documentText()).toBe('Old message'));

		await user.click(screen.getByTestId('notification-browse-templates'));
		await screen.findByTestId('template-library-empty');
		expect(
			screen
				.getAllByTestId(/^template-library-suggestion-/)
				.map(({ dataset }) => dataset.testid),
		).toStrictEqual([`template-library-suggestion-${metricsManaged.id}`]);

		await user.click(
			screen.getByTestId(`template-library-suggestion-${metricsManaged.id}`),
		);
		await waitFor(() => expect(documentText()).toBe(metricsManaged.body));
	});

	it('marks the suggestion the rule uses as In use', async () => {
		resetMockNotificationTemplates(MANAGED);
		const [metricsManaged] = MANAGED.filter(
			({ alertType }) => alertType === RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
		);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMessage(metricsManaged.body);

		await user.click(screen.getByTestId('notification-browse-templates'));

		await expect(
			screen.findByTestId(
				`template-library-suggestion-${metricsManaged.id}-in-use`,
			),
		).resolves.toBeInTheDocument();
	});

	describe('Save as template', () => {
		const MESSAGE = '**$rule.name** paged payments';

		const saveAsTemplateButton = async (): Promise<HTMLElement> => {
			const button = await screen.findByTestId('notification-save-as-template');
			await waitFor(() =>
				expect(button).not.toHaveAttribute('aria-disabled', 'true'),
			);
			return button;
		};

		it('is offered once the message is no saved template', async () => {
			renderMessage(MESSAGE);

			await expect(
				screen.findByTestId('notification-save-as-template'),
			).resolves.toBeInTheDocument();
		});

		it('is not offered while the message is a saved template', async () => {
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			const [oncall] = CUSTOM;
			renderMessage(oncall.body);

			await user.click(screen.getByTestId('notification-browse-templates'));
			await screen.findByTestId('template-library-table');

			expect(
				screen.queryByTestId('notification-save-as-template'),
			).not.toBeInTheDocument();
		});

		it("saves the message as a template for the rule's signal", async () => {
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			renderMessage(MESSAGE);

			await user.click(await saveAsTemplateButton());
			await user.type(
				await screen.findByTestId('save-as-template-name-field'),
				'Payments page',
			);
			await user.click(screen.getByTestId('save-as-template-save'));

			await waitFor(() =>
				expect(
					screen.queryByTestId('save-as-template-dialog'),
				).not.toBeInTheDocument(),
			);
			expect(mockNotificationTemplates()[0]).toMatchObject({
				name: 'Payments page',
				body: MESSAGE,
				alertType: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
				type: 'custom',
				isDefault: false,
			});
		});

		it('saves when the form is submitted, as Enter does', async () => {
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			renderMessage(MESSAGE);

			await user.click(await saveAsTemplateButton());
			const name = await screen.findByTestId<HTMLInputElement>(
				'save-as-template-name-field',
			);
			await user.type(name, 'Payments page');
			// userEvent's Enter only finds a submit button inside the form, and the
			// dialog renders its own in the footer.
			fireEvent.submit(name);

			await waitFor(() =>
				expect(mockNotificationTemplates()[0]).toMatchObject({
					name: 'Payments page',
					body: MESSAGE,
				}),
			);
		});

		it('asks for a name before saving', async () => {
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			renderMessage(MESSAGE);

			await user.click(await saveAsTemplateButton());
			await user.click(await screen.findByTestId('save-as-template-save'));

			await expect(
				screen.findByTestId('save-as-template-name-error'),
			).resolves.toHaveTextContent('Template name is required');
			expect(mockNotificationTemplates()).toHaveLength(
				NOTIFICATION_TEMPLATE_SEEDS.length,
			);
		});
	});
});
