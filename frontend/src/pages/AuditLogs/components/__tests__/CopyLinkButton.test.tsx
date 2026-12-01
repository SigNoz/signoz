import ROUTES from 'constants/routes';
import { render, screen, userEvent } from 'tests/test-utils';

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
	it('copies a link that carries the log id', async () => {
		const user = userEvent.setup();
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

	it('drops the relative time and pins the time range', async () => {
		const user = userEvent.setup();
		render(<CopyLinkButton logId="log-1" />, undefined, {
			initialRoute: '/audit-logs?relativeTime=30m',
		});

		await user.click(screen.getByTestId('audit-log-detail-copy-link'));

		const params = new URL(mockCopy.mock.calls[0][0] as string).searchParams;
		expect(params.has('relativeTime')).toBe(false);
		expect(params.has('startTime')).toBe(true);
		expect(params.has('endTime')).toBe(true);
	});

	it('keeps the other params of the page', async () => {
		const user = userEvent.setup();
		render(<CopyLinkButton logId="log-1" />, undefined, {
			initialRoute: '/audit-logs?compositeQuery=abc',
		});

		await user.click(screen.getByTestId('audit-log-detail-copy-link'));

		const params = new URL(mockCopy.mock.calls[0][0] as string).searchParams;
		expect(params.get('compositeQuery')).toBe('abc');
	});
});
