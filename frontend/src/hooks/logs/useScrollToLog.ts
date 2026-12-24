import { useCallback } from 'react';
import type { VirtualListHandle } from 'components/VirtualList/types';

type ScrollToIndexHandle = Pick<VirtualListHandle, 'scrollToIndex'>;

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
