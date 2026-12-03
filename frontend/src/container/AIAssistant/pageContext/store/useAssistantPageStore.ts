import { create } from 'zustand';

import type { AssistantScreenState } from '../types';

interface AssistantPageState {
	/** Selected tabs on the screen, outermost first. */
	activeViewPath: string[];
	screen: AssistantScreenState;
}

export const useAssistantPageStore = create<AssistantPageState>()(() => ({
	activeViewPath: [],
	screen: {},
}));

export function setAssistantActiveViewPath(activeViewPath: string[]): void {
	useAssistantPageStore.setState({ activeViewPath });
}

/** Clears the path only while it is still `[key]`, so a closing tab never clears the next owner's. */
export function clearAssistantActiveView(key: string): void {
	useAssistantPageStore.setState((state) =>
		state.activeViewPath.length === 1 && state.activeViewPath[0] === key
			? { activeViewPath: [] }
			: state,
	);
}

/** Merges into the screen state; a field set to `undefined` is cleared. */
export function setAssistantScreen(screen: AssistantScreenState): void {
	useAssistantPageStore.setState((state) => ({
		screen: { ...state.screen, ...screen },
	}));
}
