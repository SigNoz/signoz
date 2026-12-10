import { useGlobalTimeStore } from 'store/globalTime';

import { toPageTime } from '../utils/time';
import { useAssistantContext } from './useAssistantContext';

/** While a picker bound to the global time is on screen, the page carries that time. */
export function useGlobalPageTime(enabled: boolean): void {
	const selectedTime = useGlobalTimeStore((state) => state.selectedTime);

	useAssistantContext({
		state: () => {
			const time = enabled ? toPageTime(selectedTime) : null;
			return time ? { time } : null;
		},
	});
}
