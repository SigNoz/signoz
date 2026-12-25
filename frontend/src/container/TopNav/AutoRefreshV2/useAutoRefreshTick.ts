import { useInterval } from 'react-use';
import { useAppSelectedTime } from 'store/globalTime/appTimeHooks';
import {
	updateTimeInterval,
	useGlobalTimeStore,
} from 'store/globalTime/globalTimeStore';

/**
 * Advances the global time window on the auto-refresh interval. The global
 * "auto refresh disabled" flag and a custom range override the caller's `enabled`.
 */
export function useAutoRefreshTick(enabled: boolean, intervalMs: number): void {
	const selectedTime = useAppSelectedTime();
	const isAutoRefreshDisabled = useGlobalTimeStore(
		(state) => state.isAutoRefreshDisabled,
	);

	const isTicking =
		enabled &&
		intervalMs > 0 &&
		!isAutoRefreshDisabled &&
		selectedTime !== 'custom';

	useInterval(
		() => updateTimeInterval(selectedTime),
		isTicking ? intervalMs : null,
	);
}
