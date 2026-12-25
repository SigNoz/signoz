import { useEffect, useRef } from 'react';
import { updateTimeInterval } from 'store/globalTime/globalTimeStore';
import { useAppSelectedTime } from 'store/globalTime/appTimeHooks';

// Push fresh min/max back into the time store whenever the staged query changes for a
// relative time interval. The data hooks that read minTime/maxTime from it
// otherwise keep refetching with the originally frozen window and the time
// picker displays a stale absolute range.
// ref - SigNoz/signoz#8277
export function useSyncTimeOnStagedQueryChange(
	stagedQueryId: string | undefined,
): void {
	const selectedTime = useAppSelectedTime();
	const prevStagedQueryIdRef = useRef<string | undefined>(undefined);

	useEffect(() => {
		const prevId = prevStagedQueryIdRef.current;
		const currentId = stagedQueryId;
		prevStagedQueryIdRef.current = currentId;

		if (
			prevId !== undefined &&
			currentId !== undefined &&
			prevId !== currentId &&
			selectedTime !== 'custom'
		) {
			updateTimeInterval(selectedTime);
		}
	}, [stagedQueryId, selectedTime]);
}
