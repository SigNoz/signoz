import { ReactNode } from 'react';
import ROUTES from 'constants/routes';
import { act, AllTheProviders, renderHook } from 'tests/test-utils';

import { useCopyLogLink } from '../useCopyLogLink';

const mockCopy = jest.fn() as jest.MockedFunction<(text: string) => void>;

jest.mock('react-use', () => ({
	...jest.requireActual('react-use'),
	useCopyToClipboard: (): [unknown, typeof mockCopy] => [null, mockCopy],
}));

function wrapperAt(initialRoute: string) {
	return function Wrapper({ children }: { children: ReactNode }): JSX.Element {
		return (
			<AllTheProviders initialRoute={initialRoute}>{children}</AllTheProviders>
		);
	};
}

function copiedLink(): URL {
	return new URL(mockCopy.mock.calls[0][0]);
}

beforeEach(() => {
	mockCopy.mockClear();
});

describe('useCopyLogLink', () => {
	it('copies a link to the current page that carries the log id', () => {
		const { result } = renderHook(() => useCopyLogLink('log-1'), {
			wrapper: wrapperAt(ROUTES.AUDIT_LOGS),
		});

		act(() => result.current.onLogCopy());

		expect(mockCopy).toHaveBeenCalledTimes(1);
		expect(copiedLink().pathname).toBe(ROUTES.AUDIT_LOGS);
		expect(copiedLink().searchParams.get('activeLogId')).toBe('"log-1"');
	});

	it('drops the relative time and pins the time range', () => {
		const { result } = renderHook(() => useCopyLogLink('log-1'), {
			wrapper: wrapperAt(`${ROUTES.AUDIT_LOGS}?relativeTime=30m`),
		});

		act(() => result.current.onLogCopy());

		const { searchParams } = copiedLink();
		expect(searchParams.has('relativeTime')).toBe(false);
		expect(searchParams.has('startTime')).toBe(true);
		expect(searchParams.has('endTime')).toBe(true);
	});

	it('keeps the other params of the page', () => {
		const { result } = renderHook(() => useCopyLogLink('log-1'), {
			wrapper: wrapperAt(`${ROUTES.AUDIT_LOGS}?compositeQuery=abc`),
		});

		act(() => result.current.onLogCopy());

		expect(copiedLink().searchParams.get('compositeQuery')).toBe('abc');
	});

	it('copies nothing without a log id', () => {
		const { result } = renderHook(() => useCopyLogLink(), {
			wrapper: wrapperAt(ROUTES.AUDIT_LOGS),
		});

		act(() => result.current.onLogCopy());

		expect(mockCopy).not.toHaveBeenCalled();
	});
});
