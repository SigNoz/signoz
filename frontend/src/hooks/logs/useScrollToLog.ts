import { useCallback } from 'react';
import type { VirtualListLocation } from 'components/VirtualList/types';

interface ScrollToIndexHandle {
	scrollToIndex: (location: VirtualListLocation & { index: number }) => void;
}

type UseScrollToLogParams = {
	logs: Array<{ id: string }>;
	listRef: React.RefObject<ScrollToIndexHandle | null>;
};

function useScrollToLog({
	logs,
	listRef,
}: UseScrollToLogParams): (logId: string) => void {
	return useCallback(
		(logId: string): void => {
			const logIndex = logs.findIndex(({ id }) => id === logId);
			if (logIndex !== -1 && listRef.current) {
				listRef.current.scrollToIndex({
					index: logIndex,
					align: 'center',
					behavior: 'smooth',
				});
			}
		},
		[logs, listRef],
	);
}

export default useScrollToLog;
