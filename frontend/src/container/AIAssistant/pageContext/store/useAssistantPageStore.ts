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

/** Merges into the screen state; a field set to `undefined` is cleared. */
export function setAssistantScreen(screen: AssistantScreenState): void {
	useAssistantPageStore.setState((state) => ({
		screen: { ...state.screen, ...screen },
	}));
}
