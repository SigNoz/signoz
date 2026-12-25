import { toast } from '@signozhq/ui/toast';
import { renderHook } from 'tests/test-utils';

import { useNotifications } from '../useNotifications';

jest.mock('@signozhq/ui/toast', () => ({
	toast: { danger: jest.fn(), info: jest.fn(), dismiss: jest.fn() },
}));

describe('useNotifications', () => {
	it('gives an error a dismiss action, since error toasts never time out', () => {
		const { result } = renderHook(() => useNotifications());

		result.current.notifications.error({ message: 'Failed', description: 'Why' });

		expect(toast.danger).toHaveBeenCalledWith('Failed', {
			description: 'Why',
			id: undefined,
			action: { label: 'Dismiss' },
		});
	});

	it('converts the duration from seconds to the milliseconds a toast takes', () => {
		const { result } = renderHook(() => useNotifications());

		result.current.notifications.info({
			message: 'Saved',
			duration: 2,
			key: 'saved',
		});

		expect(toast.info).toHaveBeenCalledWith('Saved', {
			description: undefined,
			id: 'saved',
			action: undefined,
			timeout: 2000,
		});
	});

	it('dismisses the toast shown under a key', () => {
		const { result } = renderHook(() => useNotifications());

		result.current.notifications.destroy('saved');

		expect(toast.dismiss).toHaveBeenCalledWith('saved');
	});

	it('returns the same object on every render', () => {
		const { result, rerender } = renderHook(() => useNotifications());
		const first = result.current.notifications;

		rerender();

		expect(result.current.notifications).toBe(first);
	});
});
