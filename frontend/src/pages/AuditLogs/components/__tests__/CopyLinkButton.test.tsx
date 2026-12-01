import ROUTES from 'constants/routes';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { CopyLinkButton } from '../CopyLinkButton';

const mockCopy = jest.fn();

jest.mock('react-use', () => ({
	...jest.requireActual('react-use'),
	useCopyToClipboard: (): [unknown, jest.Mock] => [null, mockCopy],
}));

beforeEach(() => {
	mockCopy.mockClear();
});

describe('CopyLinkButton', () => {
	it('copies a link to the log on click', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<CopyLinkButton logId="log-1" />, undefined, {
			initialRoute: ROUTES.AUDIT_LOGS,
		});

		await user.click(screen.getByTestId('audit-log-detail-copy-link'));

		expect(mockCopy).toHaveBeenCalledTimes(1);
		const link = mockCopy.mock.calls[0][0] as string;
		const params = new URL(link).searchParams;
		expect(new URL(link).pathname).toBe(ROUTES.AUDIT_LOGS);
		expect(params.get('activeLogId')).toBe('"log-1"');
	});
});
