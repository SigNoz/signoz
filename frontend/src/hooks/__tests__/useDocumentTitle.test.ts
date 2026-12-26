import { renderHook } from '@testing-library/react';

import { useDocumentTitle } from '../useDocumentTitle';

describe('useDocumentTitle', () => {
	beforeEach(() => {
		jest.useFakeTimers();
		document.title = 'Initial';
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('sets the title on the next frame', () => {
		renderHook(() => useDocumentTitle('Home'));

		expect(document.title).toBe('Initial');
		jest.advanceTimersByTime(20);
		expect(document.title).toBe('Home');
	});

	it('leaves a title set by a page until its own title changes', () => {
		const { rerender } = renderHook(({ title }) => useDocumentTitle(title), {
			initialProps: { title: 'Dashboard' },
		});
		jest.advanceTimersByTime(20);

		document.title = 'My dashboard';
		rerender({ title: 'Dashboard' });
		jest.advanceTimersByTime(20);
		expect(document.title).toBe('My dashboard');

		rerender({ title: 'Alerts' });
		jest.advanceTimersByTime(20);
		expect(document.title).toBe('Alerts');
	});

	it('drops a pending title on unmount', () => {
		const { unmount } = renderHook(() => useDocumentTitle('Home'));

		unmount();
		jest.advanceTimersByTime(20);

		expect(document.title).toBe('Initial');
	});
});
