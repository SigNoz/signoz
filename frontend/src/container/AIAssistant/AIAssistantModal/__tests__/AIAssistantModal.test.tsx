import { act, render, screen } from 'tests/test-utils';

import { useAIAssistantStore } from '../../store/useAIAssistantStore';
import AIAssistantModal from '../AIAssistantModal';

jest.mock('../../ConversationView', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="conversation-view" />,
}));

describe('AIAssistantModal shortcut hint', () => {
	afterEach(() => {
		act(() => {
			useAIAssistantStore.getState().closeModal();
		});
		jest.restoreAllMocks();
	});

	it.each([
		['Command', 'macOS', 'MacIntel', 'Macintosh; Intel Mac OS X 10_15_7'],
		['Control', 'Windows', 'Win32', 'Windows NT 10.0; Win64; x64'],
		['Control', 'Linux', 'Linux x86_64', 'X11; Linux x86_64'],
	])('shows the %s key on %s', (key, _os, platform, userAgent) => {
		jest.spyOn(window.navigator, 'platform', 'get').mockReturnValue(platform);
		jest
			.spyOn(window.navigator, 'userAgent', 'get')
			.mockReturnValue(`Mozilla/5.0 (${userAgent})`);
		act(() => {
			useAIAssistantStore.getState().openModal();
		});

		render(<AIAssistantModal />);

		expect(screen.getByTestId('ai-assistant-modal-shortcut')).toHaveTextContent(
			key,
		);
	});
});
