import { ReactElement } from 'react';
import { AppContext } from 'providers/App/App';
import { IAppContext } from 'providers/App/types';
import {
	getAppContextMock,
	render,
	screen,
	userEvent,
	within,
} from 'tests/test-utils';

import SideNav from '../SideNav';

jest.mock('providers/cmdKProvider', () => ({
	useCmdK: (): { openCmdK: jest.Mock } => ({ openCmdK: jest.fn() }),
}));

jest.mock('hooks/hotkeys/useKeyboardHotkeys', () => ({
	useKeyboardHotkeys: (): Record<string, jest.Mock> => ({
		registerShortcut: jest.fn(),
		deregisterShortcut: jest.fn(),
	}),
}));

const withShortcuts = (value: string[]): IAppContext =>
	getAppContextMock('ADMIN', {
		userPreferences: [
			{ name: 'nav_shortcuts', value },
		] as unknown as IAppContext['userPreferences'],
	});

function Session({ shortcuts }: { shortcuts: string[] }): ReactElement {
	return (
		<AppContext.Provider value={withShortcuts(shortcuts)}>
			<SideNav isPinned />
		</AppContext.Provider>
	);
}

const isShortcut = (key: string): boolean =>
	within(screen.getByTestId('sidenav-shortcuts')).queryByTestId(
		`nav-item-${key}`,
	) !== null;

describe('SideNav shortcuts', () => {
	it('follows the preferences that replace the ones restored from the last visit', () => {
		const { rerender } = render(<Session shortcuts={['services']} />);
		expect(isShortcut('exceptions')).toBe(false);

		rerender(<Session shortcuts={['services', 'exceptions']} />);

		expect(isShortcut('exceptions')).toBe(true);
	});

	it('keeps an edit when the preferences from before it arrive late', async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		const { rerender } = render(<Session shortcuts={['services']} />);
		await user.click(screen.getByTestId('nav-item-pin-exceptions'));
		expect(isShortcut('exceptions')).toBe(true);

		rerender(<Session shortcuts={['services', 'logs']} />);

		expect(isShortcut('exceptions')).toBe(true);
	});
});
