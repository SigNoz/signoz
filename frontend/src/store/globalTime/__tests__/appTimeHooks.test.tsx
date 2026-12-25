import { useEffect, useState } from 'react';
import { act, render, renderHook } from '@testing-library/react';

import { useAppSelectedTime, useAppTimeRange } from '../appTimeHooks';
import { updateTimeInterval } from '../globalTimeStore';

const setRange = (start: number, end: number): void =>
	updateTimeInterval('custom', [start, end]);

describe('app time hooks', () => {
	it('renders a new time together with state set in the same effect', () => {
		setRange(1000, 2000);
		const renders: string[] = [];

		function Explorer({ stagedQuery }: { stagedQuery: string }): null {
			const { minTime } = useAppTimeRange();
			const [requested, setRequested] = useState(stagedQuery);
			renders.push(`${requested} at ${minTime / 1e6}`);

			useEffect(() => {
				if (stagedQuery === 'new') {
					setRange(3000, 4000);
					setRequested(stagedQuery);
				}
			}, [stagedQuery]);

			return null;
		}

		const { rerender } = render(<Explorer stagedQuery="old" />);
		rerender(<Explorer stagedQuery="new" />);

		expect(renders).not.toContain('old at 3000');
		expect(renders.at(-1)).toBe('new at 3000');
	});

	it('keeps the range identity when the same range is applied again', () => {
		setRange(1000, 2000);
		const { result } = renderHook(() => useAppTimeRange());
		const before = result.current;

		act(() => setRange(1000, 2000));

		expect(result.current).toBe(before);
	});

	it('follows the selected time', () => {
		const { result } = renderHook(() => useAppSelectedTime());

		act(() => updateTimeInterval('1h'));

		expect(result.current).toBe('1h');
	});
});
