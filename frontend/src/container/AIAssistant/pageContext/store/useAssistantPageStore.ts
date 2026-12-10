import { create } from 'zustand';

import type { AssistantScreenState } from '../types';

interface AssistantPageState {
	/** Selected tabs on the screen, outermost first. */
	activeViewPath: string[];
	/** The context id of the owner that set `activeViewPath`. */
	activeViewOwner: string | null;
	screen: AssistantScreenState;
}

export const useAssistantPageStore = create<AssistantPageState>()(() => ({
	activeViewPath: [],
	activeViewOwner: null,
	screen: {},
}));

export function setAssistantActiveView(ownerId: string, key: string): void {
	useAssistantPageStore.setState({
		activeViewPath: [key],
		activeViewOwner: ownerId,
	});
}

/** Clears the path only while `ownerId` still holds it, so a closing tab never clears the next owner's. */
export function clearAssistantActiveView(ownerId: string): void {
	useAssistantPageStore.setState((state) =>
		state.activeViewOwner === ownerId
			? { activeViewPath: [], activeViewOwner: null }
			: state,
	);
}

/** Merges into the screen state; a field set to `undefined` is cleared. */
export function setAssistantScreen(screen: AssistantScreenState): void {
	useAssistantPageStore.setState((state) => ({
		screen: { ...state.screen, ...screen },
	}));
}
