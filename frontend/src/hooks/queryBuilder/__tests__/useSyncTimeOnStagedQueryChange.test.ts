import { setAppTime, watchAppTime } from 'tests/appTime';
import { renderHook } from '@testing-library/react';

import { useSyncTimeOnStagedQueryChange } from '../useSyncTimeOnStagedQueryChange';

const setSelectedTime = (selectedTime: string): void =>
	setAppTime({ selectedTime });

describe('useSyncTimeOnStagedQueryChange', () => {
	let onApply: ReturnType<typeof watchAppTime>;

	beforeEach(() => {
		setSelectedTime('1h');
		onApply = watchAppTime();
	});

	it('does not move the range on initial mount when stagedQueryId is undefined', () => {
		renderHook(() => useSyncTimeOnStagedQueryChange(undefined));
		expect(onApply).not.toHaveBeenCalled();
	});

	it('does not move the range on initial mount when stagedQueryId is already defined', () => {
		renderHook(() => useSyncTimeOnStagedQueryChange('initial-id'));
		expect(onApply).not.toHaveBeenCalled();
	});

	it('does not move the range when stagedQueryId transitions from undefined to defined (first staged query arriving)', () => {
		const { rerender } = renderHook(
			({ id }: { id: string | undefined }) => useSyncTimeOnStagedQueryChange(id),
			{ initialProps: { id: undefined as string | undefined } },
		);

		rerender({ id: 'first-id' });

		expect(onApply).not.toHaveBeenCalled();
	});

	it('moves the current selectedTime to now when stagedQueryId changes', () => {
		const { rerender } = renderHook(
			({ id }: { id: string | undefined }) => useSyncTimeOnStagedQueryChange(id),
			{ initialProps: { id: 'first-id' as string | undefined } },
		);

		expect(onApply).not.toHaveBeenCalled();

		rerender({ id: 'second-id' });

		expect(onApply).toHaveBeenCalledTimes(1);
		expect(onApply).toHaveBeenCalledWith(
			expect.objectContaining({ selectedTime: '1h' }),
		);
	});

	it('does not move the range when selectedTime is "custom" even if stagedQueryId changes', () => {
		setSelectedTime('custom');
		onApply.mockClear();

		const { rerender } = renderHook(
			({ id }: { id: string | undefined }) => useSyncTimeOnStagedQueryChange(id),
			{ initialProps: { id: 'first-id' as string | undefined } },
		);

		rerender({ id: 'second-id' });

		expect(onApply).not.toHaveBeenCalled();
	});

	it('does not move the range when only selectedTime changes (stagedQueryId stable)', () => {
		const { rerender } = renderHook(
			({ id }: { id: string | undefined }) => useSyncTimeOnStagedQueryChange(id),
			{ initialProps: { id: 'stable-id' as string | undefined } },
		);

		setSelectedTime('5m');
		onApply.mockClear();
		rerender({ id: 'stable-id' });

		expect(onApply).not.toHaveBeenCalled();
	});

	it('moves once per distinct stagedQueryId change', () => {
		const { rerender } = renderHook(
			({ id }: { id: string | undefined }) => useSyncTimeOnStagedQueryChange(id),
			{ initialProps: { id: 'a' as string | undefined } },
		);

		rerender({ id: 'b' });
		rerender({ id: 'c' });
		rerender({ id: 'c' }); // no change — should not move again

		expect(onApply).toHaveBeenCalledTimes(2);
	});

	it('does not move the range when stagedQueryId transitions from defined to undefined', () => {
		const { rerender } = renderHook(
			({ id }: { id: string | undefined }) => useSyncTimeOnStagedQueryChange(id),
			{ initialProps: { id: 'first-id' as string | undefined } },
		);

		rerender({ id: undefined });

		expect(onApply).not.toHaveBeenCalled();
	});

	it('uses the latest selectedTime at the moment of stagedQueryId change', () => {
		const { rerender } = renderHook(
			({ id }: { id: string | undefined }) => useSyncTimeOnStagedQueryChange(id),
			{ initialProps: { id: 'a' as string | undefined } },
		);

		setSelectedTime('15m');
		onApply.mockClear();
		rerender({ id: 'b' });

		expect(onApply).toHaveBeenCalledWith(
			expect.objectContaining({ selectedTime: '15m' }),
		);
	});
});
