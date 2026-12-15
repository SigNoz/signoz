import { EditorView } from '@uiw/react-codemirror';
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

import TemplateForm from '../components/TemplateForm/TemplateForm';
import {
	listMockNotificationTemplates,
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from '../mocks';

const NAME = 'Disk almost full';
const TITLE = '{{ .Labels.alertname }} on {{ .Labels.host_name }}';
const BODY = '*{{ .Labels.alertname }}* is {{ .Status }}';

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
		const { data } = await listMockNotificationTemplates();
		expect(data).toHaveLength(NOTIFICATION_TEMPLATE_SEEDS.length);
	});

	it('creates the template with its name, title and body', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDone = jest.fn();
		render(<TemplateForm onDone={onDone} />);

		await user.type(screen.getByTestId('template-name-field'), NAME);
		await user.click(screen.getByTestId('template-title-field'));
		await user.paste(TITLE);
		typeBody(BODY);
		await user.click(await waitForSave());

		await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
		const { data } = await listMockNotificationTemplates();
		expect(data[0]).toMatchObject({ name: NAME, title: TITLE, body: BODY });
	});

	it('updates the template it was opened with', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDone = jest.fn();
		const [template] = NOTIFICATION_TEMPLATE_SEEDS;
		render(<TemplateForm onDone={onDone} template={template} />);

		const name = screen.getByTestId('template-name-field');
		expect(name).toHaveValue(template.name);
		await user.clear(name);
		await user.type(name, NAME);
		await user.click(await waitForSave());

		await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
		const { data } = await listMockNotificationTemplates();
		expect(data).toHaveLength(NOTIFICATION_TEMPLATE_SEEDS.length);
		expect(data.find(({ id }) => id === template.id)).toMatchObject({
			name: NAME,
			title: template.title,
			body: template.body,
		});
	});
});
