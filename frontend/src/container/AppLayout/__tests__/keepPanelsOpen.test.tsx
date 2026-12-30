import { createPortal } from 'react-dom';
import { Drawer } from '@signozhq/ui/drawer';
import { useAIAssistantStore } from 'container/AIAssistant/store/useAIAssistantStore';
import { useCloseOnOutsideClick } from 'hooks/logs/useCloseOnOutsideClick';
import { useCloseOnOutsidePress } from 'hooks/useCloseOnOutsidePress';
import { useIsAIAssistantEnabled } from 'hooks/useIsAIAssistantEnabled';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { flushPendingImports, renderAppLayout } from './testUtils';

jest.mock('hooks/useIsAIAssistantEnabled', () => ({
	useIsAIAssistantEnabled: jest.fn(),
}));

jest.mock('container/BottomStrip', () => ({
	__esModule: true,
	default: (): JSX.Element => (
		<button type="button" aria-label="Strip" data-testid="strip" />
	),
}));

jest.mock('container/AIAssistant/AIAssistantPanel', () => ({
	__esModule: true,
	default: (): JSX.Element =>
		createPortal(
			<>
				<textarea aria-label="Noz input" data-testid="noz-input" />
				{createPortal(
					<button type="button" aria-label="Noz menu" data-testid="noz-menu" />,
					document.body,
				)}
			</>,
			document.body,
		),
}));

jest.mock('container/AIAssistant/AIAssistantModal', () => ({
	__esModule: true,
	default: (): JSX.Element => (
		<button type="button" aria-label="Noz modal" data-testid="noz-modal" />
	),
}));

type OnClose = jest.MockedFunction<() => void>;

function SpanDetails({ onClose }: { onClose: () => void }): JSX.Element {
	const onPressInside = useCloseOnOutsidePress(true, onClose);
	return <div onPointerDownCapture={onPressInside} />;
}

function LogDetails({ onClose }: { onClose: () => void }): null {
	useCloseOnOutsideClick(true, onClose);
	return null;
}

async function renderLayoutWithNoz(): Promise<void> {
	renderAppLayout({ isLoggedIn: true });
	await screen.findByTestId('noz-input');
}

describe('AppLayout with a details panel open', () => {
	beforeEach(() => {
		jest.mocked(useIsAIAssistantEnabled).mockReturnValue(true);
		useAIAssistantStore.setState({ fetchThreads: jest.fn() });
	});

	it.each(['strip', 'noz-input', 'noz-menu', 'noz-modal'])(
		'keeps span and log details open on a press in %s',
		async (testId) => {
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			const closeSpan = jest.fn() as OnClose;
			const closeLog = jest.fn() as OnClose;
			await renderLayoutWithNoz();
			render(
				<>
					<SpanDetails onClose={closeSpan} />
					<LogDetails onClose={closeLog} />
				</>,
			);

			await user.click(screen.getByTestId(testId));
			await flushPendingImports();

			expect(closeSpan).not.toHaveBeenCalled();
			expect(closeLog).not.toHaveBeenCalled();

			await user.click(screen.getByTestId('page-content'));
			await flushPendingImports();

			expect(closeSpan).toHaveBeenCalledTimes(1);
			expect(closeLog).toHaveBeenCalledTimes(1);
		},
	);

	it('keeps the drawer open on Escape typed in Noz', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onClose = jest.fn() as OnClose;
		await renderLayoutWithNoz();
		render(
			<Drawer type="inspector" stack="overlay" open onClose={onClose} title="Log">
				Log body
			</Drawer>,
		);

		await user.click(screen.getByTestId('noz-input'));
		await user.keyboard('{Escape}');

		expect(onClose).not.toHaveBeenCalled();
	});
});
