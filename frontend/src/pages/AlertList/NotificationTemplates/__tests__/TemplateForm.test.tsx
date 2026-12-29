import { TooltipProvider } from '@signozhq/ui/tooltip';
import { EditorView } from '@uiw/react-codemirror';
import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { READ_ONLY_TOOLTIP } from 'components/MarkdownEditor/constants';
import { mockCodeMirrorDomApis } from 'components/QueryBuilderV2/QueryV2/__tests__/codemirrorDomMocks';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import {
	DEFAULT_LOCKED_TOOLTIP,
	MANAGED_TOOLTIP,
	SIGNAL_LOCKED_TOOLTIP,
} from '../components/TemplateForm/constants';
import TemplateForm from '../components/TemplateForm/TemplateForm';
import {
	mockNotificationTemplates,
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from 'mocks-server/__mockdata__/notificationTemplates';
import type { NotificationTemplate } from '../types';

const NAME = 'Disk almost full';
const DESCRIPTION = 'Host and mount point';
const BODY = '**$rule.name** is $alert.status';

const seed = (id: string): NotificationTemplate => {
	const found = NOTIFICATION_TEMPLATE_SEEDS.find(
		(template) => template.id === id,
	);
	if (!found) {
		throw new Error(`no seed ${id}`);
	}
	return found;
};

const LOGS_DEFAULT = seed('default-logs');
const ONCALL_BRIEF = seed('tpl-oncall-brief');
const PAYMENTS_ONCALL = seed('tpl-payments-oncall');

const typeBody = (text: string): void => {
	const view = EditorView.findFromDOM(screen.getByTestId('template-body'));
	if (!view) {
		throw new Error('editor view not mounted');
	}
	act(() => {
		view.dispatch({ changes: { from: 0, insert: text } });
	});
};

const waitForSave = async (): Promise<HTMLElement> => {
	const save = screen.getByTestId('template-save');
	await waitFor(() => expect(save).not.toHaveAttribute('aria-disabled', 'true'));
	return save;
};

describe('TemplateForm', () => {
	beforeAll(() => {
		mockCodeMirrorDomApis();
	});

	beforeEach(() => {
		resetMockNotificationTemplates();
		server.use(setupAuthzAdmin());
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('requires a name before saving', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDone = jest.fn();
		render(<TemplateForm onDone={onDone} />);

		typeBody(BODY);
		await user.click(await waitForSave());

		await expect(
			screen.findByTestId('template-name-error'),
		).resolves.toHaveTextContent('Template name is required');
		expect(onDone).not.toHaveBeenCalled();
		expect(mockNotificationTemplates()).toHaveLength(
			NOTIFICATION_TEMPLATE_SEEDS.length,
		);
	});

	it('creates a custom template with the contract fields', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDone = jest.fn();
		render(<TemplateForm onDone={onDone} />);

		await user.type(screen.getByTestId('template-name-field'), NAME);
		await user.type(
			screen.getByTestId('template-description-field'),
			DESCRIPTION,
		);
		// Clicks start a text selection, which the CodeMirror range mock can't take.
		act(() => screen.getByTestId('template-alert-type').focus());
		await user.keyboard('{Enter}');
		const logs = await screen.findByTestId(
			`template-alert-type-item-${RuletypesAlertTypeDTO.LOGS_BASED_ALERT}`,
		);
		act(() => logs.focus());
		await user.keyboard('{Enter}');
		typeBody(BODY);
		await user.click(await waitForSave());

		await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
		expect(mockNotificationTemplates()[0]).toMatchObject({
			name: NAME,
			description: DESCRIPTION,
			body: BODY,
			alertType: RuletypesAlertTypeDTO.LOGS_BASED_ALERT,
			type: 'custom',
			isDefault: false,
		});
	});

	it('makes a template the default for its signal in place of the old one', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<TemplateForm onDone={jest.fn()} template={ONCALL_BRIEF} />);

		act(() => screen.getByTestId('template-is-default').focus());
		await user.keyboard(' ');
		await user.click(await waitForSave());

		await waitFor(() =>
			expect(
				mockNotificationTemplates()
					.filter(
						({ alertType, isDefault }) =>
							isDefault && alertType === ONCALL_BRIEF.alertType,
					)
					.map(({ id }) => id),
			).toStrictEqual([ONCALL_BRIEF.id]),
		);
	});

	it('updates the template it was opened with', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDone = jest.fn();
		render(<TemplateForm onDone={onDone} template={ONCALL_BRIEF} />);

		const name = screen.getByTestId('template-name-field');
		expect(name).toHaveValue(ONCALL_BRIEF.name);
		await user.clear(name);
		await user.type(name, NAME);
		await user.click(await waitForSave());

		await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
		const data = mockNotificationTemplates();
		expect(data).toHaveLength(NOTIFICATION_TEMPLATE_SEEDS.length);
		expect(data.find(({ id }) => id === ONCALL_BRIEF.id)).toMatchObject({
			name: NAME,
			description: ONCALL_BRIEF.description,
			body: ONCALL_BRIEF.body,
		});
	});

	it('keeps the signal of a saved template', () => {
		render(<TemplateForm onDone={jest.fn()} template={ONCALL_BRIEF} />);

		expect(screen.getByTestId('template-alert-type')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
	});

	it('disables a managed default, without Save', () => {
		render(<TemplateForm onDone={jest.fn()} template={LOGS_DEFAULT} />);

		expect(screen.getByTestId('template-managed-callout')).toHaveTextContent(
			"SigNoz manages this template. It can't be edited or deleted.",
		);
		expect(screen.getByTestId('template-name-field')).toBeDisabled();
		expect(screen.getByTestId('template-description-field')).toBeDisabled();
		expect(screen.queryByTestId('template-save')).not.toBeInTheDocument();
	});

	it('makes a managed template the default again', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const replaced = { ...LOGS_DEFAULT, isDefault: false };
		resetMockNotificationTemplates([
			replaced,
			{ ...PAYMENTS_ONCALL, isDefault: true },
		]);
		render(<TemplateForm onDone={jest.fn()} template={replaced} />);
		expect(screen.getByTestId('template-managed-callout')).toHaveTextContent(
			'only made the default',
		);

		act(() => screen.getByTestId('template-is-default').focus());
		await user.keyboard(' ');
		await user.click(await waitForSave());

		await waitFor(() =>
			expect(
				mockNotificationTemplates()
					.filter(({ isDefault }) => isDefault)
					.map(({ id }) => id),
			).toStrictEqual([LOGS_DEFAULT.id]),
		);
	});

	it('keeps Save off until something changes', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<TemplateForm onDone={jest.fn()} template={ONCALL_BRIEF} />);

		expect(screen.getByTestId('template-save')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
		await user.type(screen.getByTestId('template-description-field'), '.');

		await waitForSave();
	});

	it('leaves without asking when nothing changed', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDone = jest.fn();
		render(<TemplateForm onDone={onDone} template={ONCALL_BRIEF} />);

		await user.click(screen.getByTestId('template-discard'));

		expect(onDone).toHaveBeenCalledTimes(1);
	});

	it('asks before discarding changes', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDone = jest.fn();
		render(<TemplateForm onDone={onDone} template={ONCALL_BRIEF} />);

		await user.type(screen.getByTestId('template-description-field'), '.');
		await user.click(screen.getByTestId('template-discard'));

		const confirm = await screen.findByTestId('discard-template-dialog-confirm');
		expect(onDone).not.toHaveBeenCalled();
		await user.click(confirm);
		await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
	});

	it.each([
		['template-name', LOGS_DEFAULT, MANAGED_TOOLTIP],
		['template-description', LOGS_DEFAULT, MANAGED_TOOLTIP],
		['template-alert-type', LOGS_DEFAULT, MANAGED_TOOLTIP],
		['template-alert-type', ONCALL_BRIEF, SIGNAL_LOCKED_TOOLTIP],
		['template-is-default', LOGS_DEFAULT, DEFAULT_LOCKED_TOOLTIP],
		['template-insert-block', LOGS_DEFAULT, READ_ONLY_TOOLTIP],
		['template-save', ONCALL_BRIEF, 'Nothing has changed yet.'],
	])('says why %s is disabled', async (testId, template, reason) => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<TooltipProvider delay={0}>
				<TemplateForm onDone={jest.fn()} template={template} />
			</TooltipProvider>,
		);

		await user.hover(screen.getByTestId(testId));

		await expect(screen.findByRole('tooltip')).resolves.toHaveTextContent(
			new RegExp(`^${reason}$`),
		);
	});

	it('names the default switch after the signal', () => {
		render(<TemplateForm onDone={jest.fn()} template={ONCALL_BRIEF} />);

		expect(
			screen.getByRole('switch', { name: 'Default for new Metrics rules' }),
		).toBeInTheDocument();
	});
});
