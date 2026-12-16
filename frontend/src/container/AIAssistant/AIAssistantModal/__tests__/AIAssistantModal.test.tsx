import { Drawer } from '@signozhq/ui/drawer';
import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { useAIAssistantStore } from '../../store/useAIAssistantStore';
import AIAssistantModal from '../AIAssistantModal';

jest.mock('../../ConversationView', () => ({
	__esModule: true,
	default: (): JSX.Element => (
		<textarea aria-label="Noz input" data-testid="noz-input" />
	),
}));

describe('AIAssistantModal', () => {
	afterEach(() => {
		act(() => useAIAssistantStore.getState().closeModal());
	});

	it('closes alone on Escape, leaving the drawer behind it open', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onClose = jest.fn() as jest.MockedFunction<() => void>;
		render(
			<>
				<Drawer type="inspector" stack="overlay" open onClose={onClose} title="Log">
					Log body
				</Drawer>
				<AIAssistantModal />
			</>,
		);
		act(() => useAIAssistantStore.getState().openModal());

		await user.click(screen.getByTestId('noz-input'));
		await user.keyboard('{Escape}');

		expect(screen.queryByTestId('noz-input')).not.toBeInTheDocument();
		expect(onClose).not.toHaveBeenCalled();
	});
});
