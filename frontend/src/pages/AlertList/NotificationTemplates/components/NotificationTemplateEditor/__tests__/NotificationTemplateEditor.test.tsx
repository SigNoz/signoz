import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';

import {
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from '../../../mocks';
import { HELPER_BLOCKS } from '../constants';
import NotificationTemplateEditor from '../NotificationTemplateEditor';

const IF_BLOCK = HELPER_BLOCKS.find((block) => block.id === 'if');
const [EDITED, PICKED] = NOTIFICATION_TEMPLATE_SEEDS;

const renderEditor = (
	props: Partial<Parameters<typeof NotificationTemplateEditor>[0]> = {},
): void => {
	render(
		<NotificationTemplateEditor
			value=""
			onChange={jest.fn()}
			title=""
			onApplyTemplate={jest.fn()}
			{...props}
		/>,
	);
};

describe('NotificationTemplateEditor', () => {
	beforeEach(() => resetMockNotificationTemplates());

	it('inserts the picked helper block into the body', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn();
		renderEditor({ onChange });

		await user.click(screen.getByTestId('template-insert-block'));
		await user.click(await screen.findByTestId('template-block-if'));

		await waitFor(() =>
			expect(onChange).toHaveBeenLastCalledWith(
				expect.stringContaining(IF_BLOCK?.text ?? 'missing'),
			),
		);
	});

	it('hides and shows the template help', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderEditor();

		expect(screen.getByTestId('template-help-sidebar')).toBeInTheDocument();
		await user.click(screen.getByTestId('template-help-toggle'));
		expect(screen.queryByTestId('template-help-sidebar')).not.toBeInTheDocument();
		await user.click(screen.getByTestId('template-help-toggle'));
		expect(screen.getByTestId('template-help-sidebar')).toBeInTheDocument();
	});

	it('browses the other templates and applies the picked one', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn();
		const onApplyTemplate = jest.fn();
		renderEditor({ onChange, onApplyTemplate, templateId: EDITED.id });

		await user.click(screen.getByTestId('template-browse'));
		const drawer = await screen.findByTestId('template-library-drawer');
		await within(drawer).findByTestId(`template-library-card-${PICKED.id}`);
		expect(
			within(drawer).queryByTestId(`template-library-card-${EDITED.id}`),
		).not.toBeInTheDocument();

		await user.click(
			within(drawer).getByTestId(`template-library-apply-${PICKED.id}`),
		);

		await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(PICKED.body));
		expect(onApplyTemplate).toHaveBeenCalledWith(PICKED);
	});

	it('previews the title and body with sample values', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderEditor({
			title: '$rule.name is $alert.status',
			value: 'Service **$labels.service.name**',
		});

		await user.click(screen.getByTestId('template-body-tabs-item-preview'));

		const [first] = await screen.findAllByTestId('template-preview-message');
		expect(within(first).getByTestId('template-preview-title')).toHaveTextContent(
			'High latency on checkout is firing',
		);
		expect(within(first).getByTestId('template-preview-body')).toHaveTextContent(
			'Service checkout',
		);
	});
});
