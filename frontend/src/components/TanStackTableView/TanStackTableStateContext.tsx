/* eslint-disable no-restricted-imports */
import {
	createContext,
	ReactNode,
	useCallback,
	useContext,
	useEffect,
	useRef,
} from 'react';
/* eslint-enable no-restricted-imports */
import { VisibilityState } from '@tanstack/react-table';
import { createStore, StoreApi, useStore } from 'zustand';

const CLEAR_HOVER_DELAY_MS = 100;

type TanStackTableState = {
	hoveredRowId: string | null;
	clearTimeoutId: ReturnType<typeof setTimeout> | null;
	setHoveredRowId: (id: string | null) => void;
	scheduleClearHover: (rowId: string) => void;
	columnVisibility: VisibilityState;
	setColumnVisibility: (visibility: VisibilityState) => void;
};

const createTableStateStore = (): StoreApi<TanStackTableState> =>
	createStore<TanStackTableState>((set, get) => ({
		hoveredRowId: null,
		clearTimeoutId: null,
		setHoveredRowId: (id: string | null): void => {
			const { clearTimeoutId } = get();
			if (clearTimeoutId) {
				clearTimeout(clearTimeoutId);
				set({ clearTimeoutId: null });
			}
			set({ hoveredRowId: id });
		},
		scheduleClearHover: (rowId: string): void => {
			const { clearTimeoutId } = get();
			if (clearTimeoutId) {
				clearTimeout(clearTimeoutId);
			}
			const timeoutId = setTimeout(() => {
				const current = get().hoveredRowId;
				if (current === rowId) {
					set({ hoveredRowId: null, clearTimeoutId: null });
				}
			}, CLEAR_HOVER_DELAY_MS);
			set({ clearTimeoutId: timeoutId });
		},
		columnVisibility: {},
		setColumnVisibility: (visibility: VisibilityState): void => {
			set({ columnVisibility: visibility });
		},
	}));

type TableStateStore = StoreApi<TanStackTableState>;

const TanStackTableStateContext = createContext<TableStateStore | null>(null);

/** Outside the store so that new rows and the end of their load render together. */
const CellSkeletonContext = createContext(false);

export function TanStackTableStateProvider({
	showCellSkeleton = false,
	children,
}: {
	showCellSkeleton?: boolean;
	children: ReactNode;
}): JSX.Element {
	const storeRef = useRef<TableStateStore | null>(null);
	if (!storeRef.current) {
		storeRef.current = createTableStateStore();
	}
	return (
		<TanStackTableStateContext.Provider value={storeRef.current}>
			<CellSkeletonContext.Provider value={showCellSkeleton}>
				{children}
			</CellSkeletonContext.Provider>
		</TanStackTableStateContext.Provider>
	);
}

const defaultStore = createTableStateStore();

export const useIsRowHovered = (rowId: string): boolean => {
	const store = useContext(TanStackTableStateContext);
	const isHovered = useStore(
		store ?? defaultStore,
		(s) => s.hoveredRowId === rowId,
	);
	return store ? isHovered : false;
};

export const useSetRowHovered = (rowId: string): (() => void) => {
	const store = useContext(TanStackTableStateContext);
	return useCallback(() => {
		if (store) {
			const current = store.getState().hoveredRowId;
			if (current !== rowId) {
				store.getState().setHoveredRowId(rowId);
			}
		}
	}, [store, rowId]);
};

export const useClearRowHovered = (rowId: string): (() => void) => {
	const store = useContext(TanStackTableStateContext);
	return useCallback(() => {
		if (store) {
			store.getState().scheduleClearHover(rowId);
		}
	}, [store, rowId]);
};

export const useShouldShowCellSkeleton = (): boolean =>
	useContext(CellSkeletonContext);

export const useSetColumnVisibility = (): ((
	visibility: VisibilityState,
) => void) => {
	const store = useContext(TanStackTableStateContext);
	return useCallback(
		(visibility: VisibilityState) => {
			if (store) {
				store.getState().setColumnVisibility(visibility);
			}
		},
		[store],
	);
};

export function ColumnVisibilitySync({
	visibility,
}: {
	visibility: VisibilityState;
}): null {
	const setVisibility = useSetColumnVisibility();

	useEffect(() => {
		setVisibility(visibility);
	}, [visibility, setVisibility]);

	return null;
}

export default TanStackTableStateContext;
