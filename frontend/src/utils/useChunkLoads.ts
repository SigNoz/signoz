import { create } from 'zustand';

export const useChunkLoads = create(() => ({ count: 0 }));

/** Waits a task, so `React.lazy` has the component before any boundary renders. */
export function notifyChunkLoad(): void {
	setTimeout(() => {
		useChunkLoads.setState(({ count }) => ({ count: count + 1 }));
	});
}
