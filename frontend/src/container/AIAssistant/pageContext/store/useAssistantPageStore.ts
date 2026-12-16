import { create } from 'zustand';

import type { AssistantScreenState } from '../types';

interface TabOwner {
	ownerId: string;
	key: string;
}

interface AssistantPageState {
	/** Selected tabs on the screen, outermost first. */
	activeViewPath: string[];
	/** Every mounted tab owner, oldest first; the newest one sets `activeViewPath`. */
	tabOwners: TabOwner[];
	screen: AssistantScreenState;
	/** The context id of the owner that set `screen.isLiveMode`. */
	liveModeOwner: string | null;
}

export const useAssistantPageStore = create<AssistantPageState>()(() => ({
	activeViewPath: [],
	tabOwners: [],
	screen: {},
	liveModeOwner: null,
}));

function toActiveViewPath(tabOwners: TabOwner[]): string[] {
	const newest = tabOwners.at(-1);
	return newest ? [newest.key] : [];
}

export function setAssistantActiveView(ownerId: string, key: string): void {
	useAssistantPageStore.setState((state) => {
		const tabOwners = [
			...state.tabOwners.filter((owner) => owner.ownerId !== ownerId),
			{ ownerId, key },
		];
		return { tabOwners, activeViewPath: toActiveViewPath(tabOwners) };
	});
}

/** Drops this owner's tab; the path falls back to the newest owner still mounted. */
export function clearAssistantActiveView(ownerId: string): void {
	useAssistantPageStore.setState((state) => {
		const tabOwners = state.tabOwners.filter(
			(owner) => owner.ownerId !== ownerId,
		);
		return { tabOwners, activeViewPath: toActiveViewPath(tabOwners) };
	});
}

export function setAssistantLiveMode(
	ownerId: string,
	isLiveMode: boolean,
): void {
	useAssistantPageStore.setState((state) => ({
		screen: { ...state.screen, isLiveMode },
		liveModeOwner: ownerId,
	}));
}

/** Clears live mode only while `ownerId` still holds it. */
export function clearAssistantLiveMode(ownerId: string): void {
	useAssistantPageStore.setState((state) =>
		state.liveModeOwner === ownerId
			? { screen: { ...state.screen, isLiveMode: undefined }, liveModeOwner: null }
			: state,
	);
}
