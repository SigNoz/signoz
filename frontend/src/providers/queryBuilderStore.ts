import { QueryBuilderContextType } from 'types/common/queryBuilder';
import type { StoreApi } from 'zustand';

export interface QueryBuilderStore extends Pick<
	StoreApi<QueryBuilderContextType>,
	'getState' | 'getInitialState' | 'subscribe'
> {
	/**
	 * Called while the provider renders, so a consumer that mounts in the same
	 * commit reads the new state. Pair it with `notify` once that commit is done.
	 */
	write: (state: QueryBuilderContextType) => void;
	notify: () => void;
	/**
	 * Called beside the state update that edits the query, so the readers of the
	 * query render in the provider's pass. After it they would hand a child that
	 * mounts with the edit the props of the query before it.
	 */
	announceEdit: () => void;
	subscribeToEdits: (listener: () => void) => () => void;
}

type ChangeListener = Parameters<QueryBuilderStore['subscribe']>[0];

export function createQueryBuilderStore(
	initialState: QueryBuilderContextType,
): QueryBuilderStore {
	let state = initialState;
	let notifiedState = initialState;
	const changeListeners = new Set<ChangeListener>();
	const editListeners = new Set<() => void>();

	return {
		getState: () => state,
		getInitialState: () => initialState,
		write: (next): void => {
			state = next;
		},
		notify: (): void => {
			const previous = notifiedState;
			notifiedState = state;
			changeListeners.forEach((listener) => listener(state, previous));
		},
		subscribe: (listener): (() => void) => {
			changeListeners.add(listener);
			return (): void => {
				changeListeners.delete(listener);
			};
		},
		announceEdit: (): void => editListeners.forEach((listener) => listener()),
		subscribeToEdits: (listener): (() => void) => {
			editListeners.add(listener);
			return (): void => {
				editListeners.delete(listener);
			};
		},
	};
}
