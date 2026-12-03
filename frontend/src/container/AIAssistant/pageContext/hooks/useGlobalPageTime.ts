import { useGlobalTimeStore } from 'store/globalTime';

import { toPageTime } from '../utils/time';
import { useAssistantState } from './useAssistantState';

/** While a picker bound to the global time is on screen, the page carries that time. */
export function useGlobalPageTime(enabled: boolean): void {
	const selectedTime = useGlobalTimeStore((state) => state.selectedTime);

	useAssistantState(() => {
		const time = enabled ? toPageTime(selectedTime) : null;
		return time ? { state: { time } } : null;
	});
}
