import { EditorView } from '@uiw/react-codemirror';
import { mockCodeMirrorDomApis } from 'components/QueryBuilderV2/QueryV2/__tests__/codemirrorDomMocks';
import * as createAlertContext from 'container/CreateAlert/context';
import type { ICreateAlertContextProps } from 'container/CreateAlert/context/types';
import { createMockAlertContextState } from 'container/CreateAlert/EvaluationSettings/__tests__/testUtils';
import { resetMockNotificationTemplates } from 'mocks-server/__mockdata__/notificationTemplates';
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
		resetMockNotificationTemplates();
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

	it('keeps the saved body of an existing rule', async () => {
		renderMessage('Saved body');

		await waitFor(() => expect(documentText()).toBe('Saved body'));

		expect(mockSetNotificationSettings).not.toHaveBeenCalled();
	});
});
